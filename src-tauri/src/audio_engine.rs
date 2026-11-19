use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use nnnoiseless::DenoiseState;
use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::sync::{
    atomic::{AtomicBool, AtomicU32, Ordering},
    Arc, Mutex,
};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[derive(Serialize, Clone)]
pub struct AudioWindowTarget {
    pub pid: u32,
    pub title: String,
}

#[derive(Serialize, Clone)]
pub struct RustAudioPacket {
    pub pcm_b64: String,
    pub sample_rate: u32,
    pub channels: u16,
}

#[derive(Serialize, Clone)]
pub struct DenoisedBatchResult {
    pub pcm_b64: String,
    pub vad_prob: f32,
}

pub struct AudioEngineState {
    pub mic_running: Arc<AtomicBool>,
    pub mic_muted: Arc<AtomicBool>,
    pub rnnoise_enabled: Arc<AtomicBool>,
    pub gate_threshold_bits: Arc<AtomicU32>,
    pub loopback_running: Arc<AtomicBool>,
    pub denoiser: Mutex<Box<DenoiseState<'static>>>,
}

impl AudioEngineState {
    pub fn new() -> Self {
        Self {
            mic_running: Arc::new(AtomicBool::new(false)),
            mic_muted: Arc::new(AtomicBool::new(false)),
            rnnoise_enabled: Arc::new(AtomicBool::new(true)),
            gate_threshold_bits: Arc::new(AtomicU32::new((0.003_f32).to_bits())),
            loopback_running: Arc::new(AtomicBool::new(false)),
            denoiser: Mutex::new(DenoiseState::new()),
        }
    }
}

// ==========================================
// 1. ENUMERATE RUNNING GAMES & WINDOWS BY PID
// ==========================================
#[tauri::command]
pub fn list_audio_windows() -> Vec<AudioWindowTarget> {
    #[cfg(target_os = "windows")]
    {
        use windows::core::BOOL;
        use windows::Win32::Foundation::{HWND, LPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{
            EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
            IsWindowVisible,
        };

        struct EnumCtx {
            my_pid: u32,
            map: HashMap<u32, String>,
        }

        unsafe extern "system" fn enum_wnd_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let ctx = &mut *(lparam.0 as *mut EnumCtx);
            if !IsWindowVisible(hwnd).as_bool() {
                return BOOL(1);
            }
            let len = GetWindowTextLengthW(hwnd);
            if len <= 1 {
                return BOOL(1);
            }
            let mut buf = vec![0u16; (len + 1) as usize];
            let copied = GetWindowTextW(hwnd, &mut buf);
            if copied <= 0 {
                return BOOL(1);
            }
            let title = String::from_utf16_lossy(&buf[..copied as usize]).trim().to_string();
            if title.is_empty()
                || title == "Program Manager"
                || title == "Settings"
                || title == "Windows Input Experience"
            {
                return BOOL(1);
            }

            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid != 0 && pid != ctx.my_pid {
                ctx.map.entry(pid).or_insert(title);
            }
            BOOL(1)
        }

        let mut ctx = EnumCtx {
            my_pid: std::process::id(),
            map: HashMap::new(),
        };
        unsafe {
            let _ = EnumWindows(
                Some(enum_wnd_proc),
                LPARAM(&mut ctx as *mut EnumCtx as isize),
            );
        }

        let mut out: Vec<AudioWindowTarget> = ctx
            .map
            .into_iter()
            .map(|(pid, title)| AudioWindowTarget { pid, title })
            .collect();
        out.sort_by(|a, b| a.title.to_lowercase().cmp(&b.title.to_lowercase()));
        return out;
    }

    #[cfg(not(target_os = "windows"))]
    Vec::new()
}

// Automatically resolves a WebRTC video track label ("window:132456:0", window title, or "screen:0:0")
// into the exact Process ID (PID) to capture, while blacklisting Conflict & WebView2!
#[cfg(target_os = "windows")]
fn resolve_pid_from_track_label(label: &str) -> u32 {
    use std::ffi::c_void;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};

    let clean = label.trim();
    let my_pid = std::process::id();

    // 1. Direct HWND extraction from Chromium/WebView2 track label: "window:<hwnd>:0"
    if let Some(rest) = clean.strip_prefix("window:") {
        if let Some(hwnd_str) = rest.split(':').next() {
            if let Ok(hwnd_val) = hwnd_str.parse::<isize>() {
                let mut pid: u32 = 0;
                unsafe {
                    GetWindowThreadProcessId(HWND(hwnd_val as *mut c_void), Some(&mut pid));
                }
                if pid != 0 && pid != my_pid {
                    return pid;
                }
            }
        }
    }

    let lower = clean.to_lowercase();
    let is_entire_screen = clean.is_empty()
        || lower.starts_with("screen:")
        || lower.contains("entire screen")
        || lower.contains("tela inteira")
        || lower.contains("ecrã inteiro")
        || lower.contains("display")
        || lower.contains("monitor");

    // NEVER capture system-wide desktop audio on full-screen shares!
    if is_entire_screen {
        return 0;
    }

    // 2. Match track label against visible application window titles
    let windows = list_audio_windows();
    for w in &windows {
        let wt = w.title.to_lowercase();
        if wt.contains("conflict") || wt.contains("webview") {
            continue;
        }
        if wt == lower || wt.contains(&lower) || lower.contains(&wt) {
            return w.pid;
        }
    }

    // 3. Fallback for window shares: check active non-Conflict foreground window
    unsafe {
        let fg_hwnd = GetForegroundWindow();
        if !fg_hwnd.0.is_null() {
            let mut fg_pid: u32 = 0;
            GetWindowThreadProcessId(fg_hwnd, Some(&mut fg_pid));
            if fg_pid != 0 && fg_pid != my_pid {
                if windows
                    .iter()
                    .any(|w| w.pid == fg_pid && !w.title.to_lowercase().contains("conflict"))
                {
                    return fg_pid;
                }
            }
        }
    }

    0
}

// ==========================================
// 2. STRICT APPLICATION-ONLY WASAPI CAPTURE (NO SYSTEM AUDIO!)
// ==========================================
#[tauri::command]
pub fn start_app_audio_capture(
    #[allow(unused_variables)] app: AppHandle,
    state: tauri::State<'_, Mutex<AudioEngineState>>,
    #[allow(unused_variables)] target_pid: u32,
    #[allow(unused_variables)] source_label: Option<String>,
) -> Result<String, String> {
    let mut eng = state.lock().unwrap();
    eng.loopback_running.store(false, Ordering::SeqCst);
    thread::sleep(Duration::from_millis(35));

    #[cfg(target_os = "windows")]
    {
        let resolved_pid = if target_pid > 0 {
            target_pid
        } else if let Some(ref lbl) = source_label {
            resolve_pid_from_track_label(lbl)
        } else {
            0
        };

        // STRICT RULE: Never capture system-wide audio (PID 0) or Conflict's own PID!
        if resolved_pid == 0 || resolved_pid == std::process::id() {
            return Err("No specific application window selected (System audio disabled).".into());
        }

        let running = Arc::new(AtomicBool::new(true));
        eng.loopback_running = running.clone();

        thread::spawn(move || {
            let _ = wasapi::initialize_mta();

            // Capture ONLY the target application's process tree (include_tree = true)
            let Ok(mut audio_client) =
                wasapi::AudioClient::new_application_loopback_client(resolved_pid, true)
            else {
                running.store(false, Ordering::SeqCst);
                return;
            };

            let desired_format =
                wasapi::WaveFormat::new(32, 32, &wasapi::SampleType::Float, 48000, 2, None);
            let mode = wasapi::StreamMode::EventsShared {
                autoconvert: true,
                buffer_duration_hns: 200_000,
            };

            if audio_client
                .initialize_client(&desired_format, &wasapi::Direction::Capture, &mode)
                .is_err()
            {
                running.store(false, Ordering::SeqCst);
                return;
            }

            let Ok(h_event) = audio_client.set_get_eventhandle() else {
                running.store(false, Ordering::SeqCst);
                return;
            };
            let Ok(capture_client) = audio_client.get_audiocaptureclient() else {
                running.store(false, Ordering::SeqCst);
                return;
            };

            if audio_client.start_stream().is_err() {
                running.store(false, Ordering::SeqCst);
                return;
            }

            let mut sample_queue: VecDeque<u8> = VecDeque::with_capacity(48000 * 8);
            let chunk_bytes = 1920 * 2 * 4;

            while running.load(Ordering::Relaxed) {
                let _ = h_event.wait_for_event(45);
                let _ = capture_client.read_from_device_to_deque(&mut sample_queue);

                while sample_queue.len() >= chunk_bytes {
                    let mut raw_bytes = vec![0u8; chunk_bytes];
                    for b in raw_bytes.iter_mut() {
                        *b = sample_queue.pop_front().unwrap_or(0);
                    }

                    let has_sound = raw_bytes.chunks_exact(4).any(|c| {
                        let v = f32::from_le_bytes([c[0], c[1], c[2], c[3]]);
                        v.abs() > 0.0001
                    });

                    if has_sound {
                        let _ = app.emit(
                            "rust-loopback-audio",
                            RustAudioPacket {
                                pcm_b64: BASE64.encode(&raw_bytes),
                                sample_rate: 48000,
                                channels: 2,
                            },
                        );
                    }
                }
            }

            let _ = audio_client.stop_stream();
        });

        return Ok(format!("Capturing Application PID {}", resolved_pid));
    }

    #[cfg(not(target_os = "windows"))]
    Err("Application loopback only supported on Windows".into())
}

#[tauri::command]
pub fn stop_app_audio_capture(state: tauri::State<'_, Mutex<AudioEngineState>>) {
    let eng = state.lock().unwrap();
    eng.loopback_running.store(false, Ordering::SeqCst);
}

// ==========================================
// 3. RUST AI MICROPHONE DENOISER (RNNOISE + SMOOTH VAD)
// ==========================================
#[tauri::command]
pub fn set_rust_audio_params(
    state: tauri::State<'_, Mutex<AudioEngineState>>,
    muted: Option<bool>,
    rnnoise: Option<bool>,
    gate_threshold: Option<f32>,
) {
    let eng = state.lock().unwrap();
    if let Some(m) = muted {
        eng.mic_muted.store(m, Ordering::Relaxed);
    }
    if let Some(r) = rnnoise {
        eng.rnnoise_enabled.store(r, Ordering::Relaxed);
    }
    if let Some(g) = gate_threshold {
        eng.gate_threshold_bits.store(g.to_bits(), Ordering::Relaxed);
    }
}

#[tauri::command]
pub fn denoise_audio_frame(
    state: tauri::State<'_, Mutex<AudioEngineState>>,
    pcm_b64: String,
) -> Result<DenoisedBatchResult, String> {
    let raw_bytes = BASE64.decode(pcm_b64.as_bytes()).map_err(|e| e.to_string())?;
    if raw_bytes.len() < 4 {
        return Err("Empty audio frame".into());
    }

    let sample_count = raw_bytes.len() / 4;
    let mut samples = Vec::with_capacity(sample_count);
    for chunk in raw_bytes.chunks_exact(4) {
        samples.push(f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]));
    }

    let eng = state.lock().map_err(|_| "Lock error")?;
    if !eng.rnnoise_enabled.load(Ordering::Relaxed) {
        return Ok(DenoisedBatchResult {
            pcm_b64: BASE64.encode(&raw_bytes),
            vad_prob: 1.0,
        });
    }

    let user_gate = f32::from_bits(eng.gate_threshold_bits.load(Ordering::Relaxed)).clamp(0.0005, 0.05);
    let mut denoiser = eng.denoiser.lock().map_err(|_| "Denoiser lock error")?;
    let mut out_samples = Vec::with_capacity(sample_count);
    let mut max_vad: f32 = 0.0;

    // Persistent envelope follower across 10ms frames inside this batch
    let mut smooth_vad_gain: f32 = 0.0;

    // Process exact 480-sample (10ms @ 48kHz) frames through Xiph RNNoise (nnnoiseless)
    for chunk in samples.chunks(DenoiseState::FRAME_SIZE) {
        if chunk.len() == DenoiseState::FRAME_SIZE {
            let mut in_frame = [0.0f32; DenoiseState::FRAME_SIZE];
            let mut out_frame = [0.0f32; DenoiseState::FRAME_SIZE];

            // 1. Sub-Frame Transient De-Clicker:
            // Mechanical keyboard/mouse clicks have extreme crest factor (peak >> RMS).
            // Clamping impulsive spikes before RNNoise prevents clicks from fooling the VAD!
            let mut sum_sq = 0.0f32;
            let mut peak = 0.0f32;
            for &s in chunk.iter() {
                sum_sq += s * s;
                let a = s.abs();
                if a > peak {
                    peak = a;
                }
            }
            let rms = (sum_sq / (DenoiseState::FRAME_SIZE as f32)).sqrt();
            let crest = peak / (rms + 0.0001);
            let is_click_spike = crest > 5.2 && rms < 0.08;
            let clip_ceiling = if is_click_spike { rms * 2.2 } else { 1.0 };

            for (i, &s) in chunk.iter().enumerate() {
                let clamped = s.clamp(-clip_ceiling, clip_ceiling);
                in_frame[i] = (clamped * 32767.0).clamp(-32768.0, 32767.0);
            }

            // 2. Neural Spectral Suppression (22 Bark bands + Pitch Filter)
            let vad = denoiser.process_frame(&mut out_frame, &in_frame);
            if vad > max_vad {
                max_vad = vad;
            }

            // 3. Krisp-Grade Soft-Knee VAD Gate:
            // Maps user's noise-gate slider + AI voice probability (0.0..1.0) into a dead-silent floor
            // when not speaking, and 100% natural voice when speaking.
            let vad_threshold = (0.32 + (user_gate * 12.0)).clamp(0.25, 0.78);
            let target_gain = if is_click_spike && vad < 0.75 {
                0.0
            } else if vad >= vad_threshold {
                1.0
            } else if vad <= vad_threshold * 0.35 {
                0.0 // Complete dead silence on background hiss/keyboard clacks
            } else {
                let norm = (vad - vad_threshold * 0.35) / (vad_threshold * 0.65);
                norm * norm // Smooth quadratic knee
            };

            // Per-sample exponential attack/release so transitions never click or chop syllables
            let step_coeff = if target_gain > smooth_vad_gain { 0.018 } else { 0.004 };
            for &s in &out_frame {
                smooth_vad_gain += (target_gain - smooth_vad_gain) * step_coeff;
                let sample_f32 = (s / 32768.0) * smooth_vad_gain;
                out_samples.push(sample_f32.clamp(-1.0, 1.0));
            }
        } else {
            for &s in chunk {
                out_samples.push(s * smooth_vad_gain);
            }
        }
    }

    let mut out_bytes = Vec::with_capacity(out_samples.len() * 4);
    for s in out_samples {
        out_bytes.extend_from_slice(&s.to_le_bytes());
    }

    Ok(DenoisedBatchResult {
        pcm_b64: BASE64.encode(&out_bytes),
        vad_prob: max_vad,
    })
}

#[tauri::command]
pub fn start_rust_mic_dsp(
    _app: AppHandle,
    _state: tauri::State<'_, Mutex<AudioEngineState>>,
) -> Result<String, String> {
    Ok("WebAudio DSP Active".into())
}

#[tauri::command]
pub fn stop_rust_mic_dsp(state: tauri::State<'_, Mutex<AudioEngineState>>) {
    let eng = state.lock().unwrap();
    eng.mic_running.store(false, Ordering::Relaxed);
}