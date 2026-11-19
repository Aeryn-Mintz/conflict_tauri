use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize, Default)]
pub struct VaultSnapshot {
    pub entries: HashMap<String, String>,
}

fn get_vault_dir(app: &AppHandle) -> PathBuf {
    let base = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let vault = base.join("vault");
    let _ = fs::create_dir_all(&vault);
    vault
}

fn sanitize_key(key: &str) -> String {
    key.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect()
}

#[tauri::command]
pub fn vault_save_item(app: AppHandle, key: String, value: String) -> Result<(), String> {
    let dir = get_vault_dir(&app);
    let file_path = dir.join(format!("{}.dat", sanitize_key(&key)));
    // Store raw key on line 1, and full payload on subsequent lines
    let payload = format!("{}\n{}", key, value);
    fs::write(file_path, payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn vault_remove_item(app: AppHandle, key: String) -> Result<(), String> {
    let dir = get_vault_dir(&app);
    let file_path = dir.join(format!("{}.dat", sanitize_key(&key)));
    if file_path.exists() {
        let _ = fs::remove_file(file_path);
    }
    Ok(())
}

#[tauri::command]
pub fn vault_load_all(app: AppHandle) -> HashMap<String, String> {
    let dir = get_vault_dir(&app);
    let mut map = HashMap::new();
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) == Some("dat") {
                if let Ok(content) = fs::read_to_string(&path) {
                    if let Some((orig_key, val)) = content.split_once('\n') {
                        map.insert(orig_key.to_string(), val.to_string());
                    }
                }
            }
        }
    }
    map
}

#[tauri::command]
pub fn vault_export_bundle(app: AppHandle) -> Result<String, String> {
    let all = vault_load_all(app);
    let snap = VaultSnapshot { entries: all };
    serde_json::to_string_pretty(&snap).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn vault_import_bundle(app: AppHandle, json_bundle: String) -> Result<usize, String> {
    let snap: VaultSnapshot = serde_json::from_str(&json_bundle).map_err(|e| e.to_string())?;
    let count = snap.entries.len();
    for (k, v) in snap.entries {
        let _ = vault_save_item(app.clone(), k, v);
    }
    Ok(count)
}