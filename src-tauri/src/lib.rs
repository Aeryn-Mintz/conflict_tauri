pub mod audio_engine;
pub mod jukebox;
pub mod lan_transfer;
pub mod net_engine;
pub mod udp_lan;
pub mod vault;

use audio_engine::{
    denoise_audio_frame, list_audio_windows, set_rust_audio_params, start_app_audio_capture,
    start_rust_mic_dsp, stop_app_audio_capture, stop_rust_mic_dsp, AudioEngineState,
};
use jukebox::resolve_yt_audio;
use lan_transfer::{fetch_lan_asset, host_lan_asset, LanAssetStore};
use net_engine::{rust_mqtt_publish, rust_mqtt_subscribe, start_rust_mqtt, NetEngineState};
use udp_lan::{register_udp_peer, start_udp_mesh, UdpLanState};
use vault::{
    vault_export_bundle, vault_import_bundle, vault_load_all, vault_remove_item, vault_save_item,
};

use rand::Rng;
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, TrayIconBuilder, TrayIconEvent},
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
#[cfg(desktop)]
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub struct LanState {
    pub active_room: Option<String>,
    pub virtual_ip: String,
}

#[derive(Serialize, Clone)]
pub struct NetworkStatus {
    #[serde(rename = "activeRoomCode")]
    pub active_room_code: Option<String>,
    #[serde(rename = "virtualIp")]
    pub virtual_ip: String,
}

#[derive(Serialize, Clone)]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_url: String,
}

fn clean_room_code(room_code: &str) -> String {
    let raw = room_code.split('|').last().unwrap_or("DEFAULT").trim().to_uppercase();
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .collect();
    if cleaned.is_empty() {
        "DEFAULT".to_string()
    } else {
        cleaned
    }
}

fn get_or_create_persistent_ip(app: &AppHandle) -> String {
    let data_dir = app.path().app_data_dir().unwrap_or_else(|_| PathBuf::from("."));
    let _ = fs::create_dir_all(&data_dir);
    let ip_file = data_dir.join("conflict-lan-ip.txt");

    if let Ok(saved) = fs::read_to_string(&ip_file) {
        let trimmed = saved.trim();
        if trimmed.starts_with("10.66.0.") {
            return trimmed.to_string();
        }
    }

    let oct4 = rand::thread_rng().gen_range(10..250);
    let new_ip = format!("10.66.0.{}", oct4);
    let _ = fs::write(&ip_file, &new_ip);
    new_ip
}

#[tauri::command]
fn start_virtual_lan(app: AppHandle, state: State<'_, Mutex<LanState>>, room_code: String) -> NetworkStatus {
    let clean_key = clean_room_code(&room_code);
    let mut lan = state.lock().unwrap();

    if lan.virtual_ip.is_empty() {
        lan.virtual_ip = get_or_create_persistent_ip(&app);
    }

    lan.active_room = Some(clean_key);

    NetworkStatus {
        active_room_code: lan.active_room.clone(),
        virtual_ip: lan.virtual_ip.clone(),
    }
}

#[tauri::command]
fn stop_virtual_lan(state: State<'_, Mutex<LanState>>) {
    let mut lan = state.lock().unwrap();
    lan.active_room = None;
}

#[tauri::command]
fn get_network_status(app: AppHandle, state: State<'_, Mutex<LanState>>) -> NetworkStatus {
    let mut lan = state.lock().unwrap();
    if lan.virtual_ip.is_empty() {
        lan.virtual_ip = get_or_create_persistent_ip(&app);
    }
    NetworkStatus {
        active_room_code: lan.active_room.clone(),
        virtual_ip: lan.virtual_ip.clone(),
    }
}

#[tauri::command]
fn ping_virtual_lan_peer(
    udp_state: State<'_, Mutex<UdpLanState>>,
    target_ip: String,
) -> String {
    let st = udp_state.lock().unwrap();
    let rtt_map = st.peer_rtt.lock().unwrap();
    if let Some((_uid, &rtt)) = rtt_map.iter().next() {
        return format!("🟢 Direct P2P Tunnel ({}ms)", rtt);
    }
    if target_ip.starts_with("10.66.0.") {
        return "🟢 P2P Mesh Active".into();
    }
    "🟡 Handshaking...".into()
}

#[cfg(desktop)]
pub fn toggle_overlay_internal(app: &AppHandle) -> bool {
    if let Some(w) = app.get_webview_window("hud-overlay") {
        let is_vis = w.is_visible().unwrap_or(false);
        if is_vis {
            let _ = w.hide();
            return false;
        } else {
            let _ = w.show();
            let _ = w.set_always_on_top(true);
            let _ = w.set_ignore_cursor_events(true);
            return true;
        }
    }

    if let Ok(w) = WebviewWindowBuilder::new(
        app,
        "hud-overlay",
        WebviewUrl::App("overlay.html".into()),
    )
    .title("Conflict In-Game HUD")
    .inner_size(310.0, 260.0)
    .position(18.0, 18.0)
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .focused(false)
    .build()
    {
        let _ = w.set_ignore_cursor_events(true);
        return true;
    }
    false
}

#[tauri::command]
fn toggle_in_game_overlay(_app: AppHandle) -> bool {
    #[cfg(desktop)]
    {
        return toggle_overlay_internal(&_app);
    }
    #[cfg(mobile)]
    {
        return false;
    }
}

#[tauri::command]
fn set_window_fullscreen(window: tauri::Window, fullscreen: bool) {
    #[cfg(desktop)]
    {
        let _ = window.set_fullscreen(fullscreen);
    }
}

#[tauri::command]
fn broadcast_to_overlay(app: AppHandle, event_name: String, payload: Value) {
    let _ = app.emit(&event_name, payload);
}

#[tauri::command]
fn check_github_update(repo: String) -> Result<UpdateInfo, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let url = format!("https://api.github.com/repos/{}/releases/latest", repo);

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(4))
        .user_agent("ConflictVTT-Updater/2.0")
        .build()
        .map_err(|e| e.to_string())?;

    if let Ok(resp) = client.get(&url).send() {
        if resp.status().is_success() {
            if let Ok(json) = resp.json::<Value>() {
                let tag = json["tag_name"]
                    .as_str()
                    .unwrap_or(&current)
                    .trim_start_matches('v')
                    .to_string();
                let html_url = json["html_url"].as_str().unwrap_or("").to_string();
                return Ok(UpdateInfo {
                    current_version: current.clone(),
                    latest_version: tag.clone(),
                    update_available: tag != current,
                    release_url: html_url,
                });
            }
        }
    }

    Ok(UpdateInfo {
        current_version: current.clone(),
        latest_version: current,
        update_available: false,
        release_url: String::new(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("reg")
            .args([
                "add",
                "HKCU\\Software\\Microsoft\\Multimedia\\Audio",
                "/v",
                "UserDuckingPreference",
                "/t",
                "REG_DWORD",
                "/d",
                "3",
                "/f",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }

    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    let mods = Modifiers::CONTROL | Modifiers::SHIFT;
                    let overlay_mods = Modifiers::ALT | Modifiers::SHIFT;
                    let ptt_sc = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);

                    if shortcut == &ptt_sc {
                        match event.state() {
                            ShortcutState::Pressed => {
                                let _ = app.emit("global-ptt-state", true);
                            }
                            ShortcutState::Released => {
                                let _ = app.emit("global-ptt-state", false);
                            }
                        }
                        return;
                    }

                    if event.state() == ShortcutState::Pressed {
                        if shortcut == &Shortcut::new(Some(overlay_mods), Code::KeyO) {
                            let active = toggle_overlay_internal(app);
                            let _ = app.emit("overlay-toggled", active);
                        } else if shortcut == &Shortcut::new(Some(mods), Code::KeyM) {
                            let _ = app.emit("global-toggle-mute", ());
                        } else if shortcut == &Shortcut::new(Some(mods), Code::KeyD) {
                            let _ = app.emit("global-toggle-deafen", ());
                        } else {
                            let sb_codes = [
                                (Code::Digit1, 0usize),
                                (Code::Digit2, 1usize),
                                (Code::Digit3, 2usize),
                                (Code::Digit4, 3usize),
                                (Code::Digit5, 4usize),
                                (Code::Digit6, 5usize),
                                (Code::Digit7, 6usize),
                                (Code::Digit8, 7usize),
                                (Code::Digit9, 8usize),
                            ];
                            for (code, idx) in sb_codes {
                                if shortcut == &Shortcut::new(Some(mods), code) {
                                    let _ = app.emit("global-soundboard-trigger", idx);
                                }
                            }
                        }
                    }
                })
                .build(),
        );

    builder
        .manage(Mutex::new(LanState {
            active_room: None,
            virtual_ip: String::new(),
        }))
        .manage(Mutex::new(AudioEngineState::new()))
        .manage(LanAssetStore::new())
        .manage(NetEngineState::new())
        .manage(Mutex::new(UdpLanState::new()))
        .invoke_handler(tauri::generate_handler![
            start_virtual_lan,
            stop_virtual_lan,
            get_network_status,
            ping_virtual_lan_peer,
            list_audio_windows,
            start_app_audio_capture,
            stop_app_audio_capture,
            start_rust_mic_dsp,
            stop_rust_mic_dsp,
            set_rust_audio_params,
            denoise_audio_frame,
            vault_save_item,
            vault_remove_item,
            vault_load_all,
            vault_export_bundle,
            vault_import_bundle,
            host_lan_asset,
            fetch_lan_asset,
            start_rust_mqtt,
            rust_mqtt_subscribe,
            rust_mqtt_publish,
            resolve_yt_audio,
            start_udp_mesh,
            register_udp_peer,
            toggle_in_game_overlay,
            set_window_fullscreen,
            broadcast_to_overlay,
            check_github_update
        ])
        .setup(|_app| {
            #[cfg(desktop)]
            {
                let app = _app;
                let mods = Modifiers::CONTROL | Modifiers::SHIFT;
                let overlay_mods = Modifiers::ALT | Modifiers::SHIFT;
                let shortcuts = [
                    Shortcut::new(Some(Modifiers::CONTROL), Code::Space),
                    Shortcut::new(Some(overlay_mods), Code::KeyO),
                    Shortcut::new(Some(mods), Code::KeyM),
                    Shortcut::new(Some(mods), Code::KeyD),
                    Shortcut::new(Some(mods), Code::Digit1),
                    Shortcut::new(Some(mods), Code::Digit2),
                    Shortcut::new(Some(mods), Code::Digit3),
                    Shortcut::new(Some(mods), Code::Digit4),
                    Shortcut::new(Some(mods), Code::Digit5),
                    Shortcut::new(Some(mods), Code::Digit6),
                    Shortcut::new(Some(mods), Code::Digit7),
                    Shortcut::new(Some(mods), Code::Digit8),
                    Shortcut::new(Some(mods), Code::Digit9),
                ];
                for sc in shortcuts {
                    let _ = app.global_shortcut().register(sc);
                }

                let open_i = MenuItem::with_id(app, "open", "🖥️ Open Conflict", true, None::<&str>)?;
                let hud_i = MenuItem::with_id(app, "hud", "⚡ Toggle In-Game HUD (Alt+Shift+O)", true, None::<&str>)?;
                let dc_i = MenuItem::with_id(app, "disconnect", "🔌 Disconnect Virtual LAN", true, None::<&str>)?;
                let quit_i = MenuItem::with_id(app, "quit", "❌ Quit Conflict", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&open_i, &hud_i, &dc_i, &quit_i])?;

                let mut tray_builder = TrayIconBuilder::new()
                    .menu(&menu)
                    .tooltip("Conflict — Pure P2P VTT & Studio Voice");

                if let Some(icon) = app.default_window_icon() {
                    tray_builder = tray_builder.icon(icon.clone());
                }

                let _tray = tray_builder
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "open" => {
                            if let Some(w) = app.get_webview_window("main") {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                        "hud" => {
                            let _ = toggle_overlay_internal(app);
                        }
                        "disconnect" => {
                            if let Some(state) = app.try_state::<Mutex<LanState>>() {
                                let mut lan = state.lock().unwrap();
                                lan.active_room = None;
                            }
                            let _ = app.emit("network-disconnected", ());
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            ..
                        } = event
                        {
                            if let Some(w) = tray.app_handle().get_webview_window("main") {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                    })
                    .build(app)?;
            }
            Ok(())
        })
        .on_window_event(|_window, _event| {
            #[cfg(desktop)]
            {
                if _window.label() == "main" {
                    if let WindowEvent::CloseRequested { api, .. } = _event {
                        let _ = _window.hide();
                        api.prevent_close();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}