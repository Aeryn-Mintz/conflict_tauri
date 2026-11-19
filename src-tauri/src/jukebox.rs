use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

#[derive(Serialize, Clone)]
pub struct DirectAudioStream {
    pub video_id: String,
    pub title: String,
    pub audio_url: String,
    pub thumbnail: String,
}

#[tauri::command]
pub fn resolve_yt_audio(video_id: String) -> Result<DirectAudioStream, String> {
    let clean_id: String = video_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if clean_id.len() < 6 {
        return Err("Invalid video ID".into());
    }

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(4))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) ConflictVTT/2.0")
        .build()
        .map_err(|e| e.to_string())?;

    // Query fast public Piped/Invidious audio stream endpoints (zero CORS, ad-free m4a/webm streams)
    let piped_apis = [
        format!("https://pipedapi.kavin.rocks/streams/{}", clean_id),
        format!("https://pipedapi.tokhmi.xyz/streams/{}", clean_id),
        format!("https://pipedapi.moomoo.me/streams/{}", clean_id),
    ];

    for url in &piped_apis {
        if let Ok(resp) = client.get(url).send() {
            if resp.status().is_success() {
                if let Ok(json) = resp.json::<Value>() {
                    let title = json["title"]
                        .as_str()
                        .unwrap_or("Bard's Track")
                        .to_string();
                    let thumb = json["thumbnailUrl"]
                        .as_str()
                        .unwrap_or("")
                        .to_string();

                    if let Some(streams) = json["audioStreams"].as_array() {
                        // Prefer m4a/mp4 or highest bitrate opus stream
                        let mut best_url = String::new();
                        let mut best_bitrate = 0i64;

                        for s in streams {
                            let s_url = s["url"].as_str().unwrap_or("");
                            let bitrate = s["bitrate"].as_i64().unwrap_or(0);
                            if !s_url.is_empty() && bitrate > best_bitrate {
                                best_bitrate = bitrate;
                                best_url = s_url.to_string();
                            }
                        }

                        if !best_url.is_empty() {
                            return Ok(DirectAudioStream {
                                video_id: clean_id,
                                title,
                                audio_url: best_url,
                                thumbnail: thumb,
                            });
                        }
                    }
                }
            }
        }
    }

    Err("Direct stream unavailable; using standard player".into())
}