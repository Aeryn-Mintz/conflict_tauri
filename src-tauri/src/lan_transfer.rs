use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

pub struct LanAssetStore {
    pub blobs: Arc<Mutex<HashMap<String, String>>>,
}

impl LanAssetStore {
    pub fn new() -> Self {
        let blobs: Arc<Mutex<HashMap<String, String>>> = Arc::new(Mutex::new(HashMap::new()));
        let server_blobs = blobs.clone();

        // Spawn lightweight TCP server on port 17777 for instant 10.66.0.x P2P transfers
        thread::spawn(move || {
            if let Ok(listener) = TcpListener::bind("0.0.0.0:17777") {
                for stream in listener.incoming().flatten() {
                    let store = server_blobs.clone();
                    thread::spawn(move || {
                        handle_peer_request(stream, store);
                    });
                }
            }
        });

        Self { blobs }
    }
}

fn handle_peer_request(mut stream: TcpStream, store: Arc<Mutex<HashMap<String, String>>>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(10)));

    let mut req_buf = [0u8; 256];
    if let Ok(n) = stream.read(&mut req_buf) {
        if n == 0 {
            return;
        }
        let asset_id = String::from_utf8_lossy(&req_buf[..n]).trim().to_string();
        let payload_opt = {
            let map = store.lock().unwrap();
            map.get(&asset_id).cloned()
        };
        if let Some(payload) = payload_opt {
            let _ = stream.write_all(payload.as_bytes());
            let _ = stream.flush();
        }
    }
}

#[tauri::command]
pub fn host_lan_asset(
    state: tauri::State<'_, LanAssetStore>,
    asset_id: String,
    payload: String,
) -> Result<(), String> {
    let mut map = state.blobs.lock().unwrap();
    // Keep at most 15 recent large assets in RAM
    if map.len() >= 15 {
        if let Some(first_key) = map.keys().next().cloned() {
            map.remove(&first_key);
        }
    }
    map.insert(asset_id, payload);
    Ok(())
}

#[tauri::command]
pub fn fetch_lan_asset(peer_ip: String, asset_id: String) -> Result<String, String> {
    let clean_ip: String = peer_ip
        .chars()
        .filter(|c| c.is_ascii_digit() || *c == '.')
        .collect();
    if !clean_ip.starts_with("10.66.0.") {
        return Err("Invalid Virtual LAN IP".into());
    }

    let addr = format!("{}:17777", clean_ip);
    let sock_addr: std::net::SocketAddr = addr.parse().map_err(|e: std::net::AddrParseError| e.to_string())?;

    let mut stream = TcpStream::connect_timeout(&sock_addr, Duration::from_millis(900))
        .map_err(|e| e.to_string())?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(8)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));

    stream
        .write_all(asset_id.as_bytes())
        .map_err(|e| e.to_string())?;
    stream.flush().map_err(|e| e.to_string())?;

    let mut out = String::new();
    stream.read_to_string(&mut out).map_err(|e| e.to_string())?;
    if out.is_empty() {
        return Err("Empty response".into());
    }
    Ok(out)
}