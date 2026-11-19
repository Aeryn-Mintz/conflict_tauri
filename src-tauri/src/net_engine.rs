use rumqttc::{Client, Event, Incoming, MqttOptions, Packet, QoS};
use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

#[derive(Serialize, Clone)]
struct RustMqttMsg {
    topic: String,
    payload: String,
}

pub struct NetEngineState {
    clients: Arc<Mutex<Vec<Client>>>,
    subscribed_topics: Arc<Mutex<Vec<String>>>,
}

impl NetEngineState {
    pub fn new() -> Self {
        Self {
            clients: Arc::new(Mutex::new(Vec::new())),
            subscribed_topics: Arc::new(Mutex::new(Vec::new())),
        }
    }
}

#[tauri::command]
pub fn start_rust_mqtt(
    app: AppHandle,
    state: State<'_, NetEngineState>,
    room_code: String,
    topics: Vec<String>,
) {
    {
        let mut subs = state.subscribed_topics.lock().unwrap();
        *subs = topics.clone();
    }

    {
        let mut old_clients = state.clients.lock().unwrap();
        for mut c in old_clients.drain(..) {
            let _ = c.try_disconnect();
        }
    }

    let brokers = [
        ("broker.emqx.io", 1883),
        ("broker.hivemq.com", 1883),
    ];

    for (host, port) in brokers {
        let client_id = format!("cfl_rust_{}_{}", room_code, rand::random::<u32>());
        let mut mqttoptions = MqttOptions::new(client_id, host, port);
        mqttoptions.set_keep_alive(Duration::from_secs(25));
        mqttoptions.set_max_packet_size(262_144, 262_144);

        let (client, mut connection) = Client::new(mqttoptions, 256);

        for t in &topics {
            let _ = client.try_subscribe(t, QoS::AtMostOnce);
        }

        state.clients.lock().unwrap().push(client.clone());

        let app_clone = app.clone();
        let subs_arc = state.subscribed_topics.clone();

        thread::spawn(move || {
            for notification in connection.iter() {
                match notification {
                    Ok(Event::Incoming(Incoming::ConnAck(_))) => {
                        let current_subs = subs_arc.lock().unwrap().clone();
                        for t in current_subs {
                            let _ = client.try_subscribe(t, QoS::AtMostOnce);
                        }
                        let _ = app_clone.emit("rust-mqtt-connected", ());
                    }
                    Ok(Event::Incoming(Packet::Publish(publish))) => {
                        if let Ok(payload_str) = String::from_utf8(publish.payload.to_vec()) {
                            let _ = app_clone.emit(
                                "rust-mqtt-msg",
                                RustMqttMsg {
                                    topic: publish.topic,
                                    payload: payload_str,
                                },
                            );
                        }
                    }
                    Err(_) => {
                        thread::sleep(Duration::from_millis(2000));
                    }
                    _ => {}
                }
            }
        });
    }
}

#[tauri::command]
pub fn rust_mqtt_subscribe(state: State<'_, NetEngineState>, topic: String) {
    {
        let mut subs = state.subscribed_topics.lock().unwrap();
        if !subs.contains(&topic) {
            subs.push(topic.clone());
        }
    }
    if let Ok(mut clients) = state.clients.try_lock() {
        for c in clients.iter_mut() {
            let _ = c.try_subscribe(&topic, QoS::AtMostOnce);
        }
    }
}

#[tauri::command]
pub fn rust_mqtt_publish(state: State<'_, NetEngineState>, topics: Vec<String>, payload: String) {
    // Non-blocking try_lock + try_publish so the main UI thread NEVER freezes or crashes!
    if let Ok(mut clients) = state.clients.try_lock() {
        let bytes = payload.into_bytes();
        for c in clients.iter_mut() {
            for t in &topics {
                let _ = c.try_publish(t, QoS::AtMostOnce, false, bytes.clone());
            }
        }
    }
}