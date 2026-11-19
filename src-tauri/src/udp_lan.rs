use serde::Serialize;
use std::collections::HashMap;
use std::net::{SocketAddr, ToSocketAddrs, UdpSocket};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Serialize, Clone)]
pub struct UdpPeerStatus {
    pub user_id: String,
    pub endpoint: String,
    pub rtt_ms: u64,
}

pub struct UdpLanState {
    pub socket: Option<UdpSocket>,
    pub public_endpoint: Arc<Mutex<String>>,
    pub peers: Arc<Mutex<HashMap<String, SocketAddr>>>,
    pub peer_rtt: Arc<Mutex<HashMap<String, u64>>>,
    pub running: Arc<AtomicBool>,
}

impl UdpLanState {
    pub fn new() -> Self {
        Self {
            socket: None,
            public_endpoint: Arc::new(Mutex::new(String::new())),
            peers: Arc::new(Mutex::new(HashMap::new())),
            peer_rtt: Arc::new(Mutex::new(HashMap::new())),
            running: Arc::new(AtomicBool::new(false)),
        }
    }
}

fn discover_stun_endpoint(sock: &UdpSocket) -> Option<String> {
    // Minimal RFC 5389 STUN Binding Request (20 bytes)
    let mut req = [0u8; 20];
    req[0] = 0x00;
    req[1] = 0x01; // Binding Request
    req[4..8].copy_from_slice(&[0x21, 0x12, 0xA4, 0x42]); // Magic Cookie
    for i in 8..20 {
        req[i] = (i as u8).wrapping_mul(37);
    }

    let stun_servers = [
        "stun.l.google.com:19302",
        "stun.cloudflare.com:3478",
        "stun1.l.google.com:19302",
    ];

    let _ = sock.set_read_timeout(Some(Duration::from_millis(750)));

    for srv in &stun_servers {
        if let Ok(mut addrs) = srv.to_socket_addrs() {
            if let Some(addr) = addrs.find(|a| a.is_ipv4()) {
                let _ = sock.send_to(&req, addr);
                let mut buf = [0u8; 512];
                if let Ok((len, _)) = sock.recv_from(&mut buf) {
                    if len >= 20 && buf[0] == 0x01 && buf[1] == 0x01 {
                        let mut idx = 20;
                        while idx + 4 <= len {
                            let attr_type = u16::from_be_bytes([buf[idx], buf[idx + 1]]);
                            let attr_len = u16::from_be_bytes([buf[idx + 2], buf[idx + 3]]) as usize;
                            idx += 4;
                            if idx + attr_len > len {
                                break;
                            }
                            // 0x0020 = XOR-MAPPED-ADDRESS
                            if attr_type == 0x0020 && attr_len >= 8 && buf[idx + 1] == 0x01 {
                                let port = u16::from_be_bytes([buf[idx + 2], buf[idx + 3]]) ^ 0x2112;
                                let ip = [
                                    buf[idx + 4] ^ 0x21,
                                    buf[idx + 5] ^ 0x12,
                                    buf[idx + 6] ^ 0xA4,
                                    buf[idx + 7] ^ 0x42,
                                ];
                                return Some(format!("{}.{}.{}.{}:{}", ip[0], ip[1], ip[2], ip[3], port));
                            }
                            idx += (attr_len + 3) & !3;
                        }
                    }
                }
            }
        }
    }
    None
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

#[tauri::command]
pub fn start_udp_mesh(
    app: AppHandle,
    state: tauri::State<'_, Mutex<UdpLanState>>,
    my_user_id: String,
) -> Result<String, String> {
    let mut st = state.lock().unwrap();
    if st.running.load(Ordering::Relaxed) {
        let ep = st.public_endpoint.lock().unwrap().clone();
        return Ok(ep);
    }

    // Bind to port 17778 (or any available OS UDP port if multiple instances run on 1 PC)
    let sock = UdpSocket::bind("0.0.0.0:17778")
        .or_else(|_| UdpSocket::bind("0.0.0.0:0"))
        .map_err(|e| e.to_string())?;

    let pub_ep = discover_stun_endpoint(&sock).unwrap_or_else(|| {
        sock.local_addr()
            .map(|a| a.to_string())
            .unwrap_or_else(|_| "0.0.0.0:17778".into())
    });

    *st.public_endpoint.lock().unwrap() = pub_ep.clone();
    st.running.store(true, Ordering::SeqCst);
    st.socket = sock.try_clone().ok();

    let running = st.running.clone();
    let peers = st.peers.clone();
    let peer_rtt = st.peer_rtt.clone();
    let recv_sock = sock.try_clone().map_err(|e| e.to_string())?;

    // 1. UDP Hole-Punch Receiver & Echo Responder Thread
    let app_clone = app.clone();
    let my_uid_recv = my_user_id.clone();
    thread::spawn(move || {
        let _ = recv_sock.set_read_timeout(Some(Duration::from_millis(500)));
        let mut buf = [0u8; 2048];

        while running.load(Ordering::Relaxed) {
            if let Ok((len, src_addr)) = recv_sock.recv_from(&mut buf) {
                if len == 0 {
                    continue;
                }
                let msg = String::from_utf8_lossy(&buf[..len]);
                if let Some(rest) = msg.strip_prefix("CFL_PING:") {
                    // Format: CFL_PING:<sender_uid>:<timestamp_ms>
                    let parts: Vec<&str> = rest.split(':').collect();
                    if parts.len() >= 2 {
                        let sender_uid = parts[0];
                        let ts = parts[1];
                        peers.lock().unwrap().insert(sender_uid.to_string(), src_addr);
                        let pong = format!("CFL_PONG:{}:{}", my_uid_recv, ts);
                        let _ = recv_sock.send_to(pong.as_bytes(), src_addr);
                    }
                } else if let Some(rest) = msg.strip_prefix("CFL_PONG:") {
                    // Format: CFL_PONG:<sender_uid>:<orig_timestamp_ms>
                    let parts: Vec<&str> = rest.split(':').collect();
                    if parts.len() >= 2 {
                        let sender_uid = parts[0].to_string();
                        if let Ok(sent_ts) = parts[1].parse::<u64>() {
                            let rtt = now_ms().saturating_sub(sent_ts);
                            peer_rtt.lock().unwrap().insert(sender_uid.clone(), rtt);
                            let _ = app_clone.emit(
                                "udp-peer-verified",
                                UdpPeerStatus {
                                    user_id: sender_uid,
                                    endpoint: src_addr.to_string(),
                                    rtt_ms: rtt,
                                },
                            );
                        }
                    }
                }
            }
        }
    });

    // 2. Periodic UDP Hole-Punch Keepalive Thread (Punches through NAT firewalls every 3s)
    let run_punch = st.running.clone();
    let peers_punch = st.peers.clone();
    thread::spawn(move || {
        let mut last_punch = Instant::now();
        while run_punch.load(Ordering::Relaxed) {
            if last_punch.elapsed() >= Duration::from_secs(3) {
                last_punch = Instant::now();
                let targets: Vec<(String, SocketAddr)> = peers_punch
                    .lock()
                    .unwrap()
                    .iter()
                    .map(|(k, v)| (k.clone(), *v))
                    .collect();
                let ts = now_ms();
                for (_uid, addr) in targets {
                    let pkt = format!("CFL_PING:{}:{}", my_user_id, ts);
                    let _ = sock.send_to(pkt.as_bytes(), addr);
                }
            }
            thread::sleep(Duration::from_millis(400));
        }
    });

    Ok(pub_ep)
}

#[tauri::command]
pub fn register_udp_peer(
    state: tauri::State<'_, Mutex<UdpLanState>>,
    user_id: String,
    endpoint: String,
    my_user_id: String,
) -> Result<(), String> {
    let addr: SocketAddr = endpoint.parse().map_err(|_| "Invalid peer endpoint")?;
    let st = state.lock().unwrap();
    st.peers.lock().unwrap().insert(user_id, addr);

    // Fire immediate 3-packet burst to punch NAT pinhole right away
    if let Some(ref sock) = st.socket {
        let pkt = format!("CFL_PING:{}:{}", my_user_id, now_ms());
        for _ in 0..3 {
            let _ = sock.send_to(pkt.as_bytes(), addr);
        }
    }
    Ok(())
}