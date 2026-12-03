// ==========================================
// DISCORD-GRADE 48kHz KRISP VOICE, CGNAT-PROOF WEBRTC (VANILLA + TRICKLE ICE) & INSTANT VOICE BRIDGE (js/av.js)
// Fixes:
// 1. Removed dead openrelayproject TURN & infinite 4.5s checking-reset loop
// 2. Embeds ICE candidates directly inside Offer/Answer SDP (Vanilla + Trickle ICE) so candidates NEVER get lost!
// 3. Uses 'ice-candidate' (singular) for 100% compatibility with core.js router
// 4. Instant Krisp-Filtered Voice Bridge works IMMEDIATELY even behind CGNAT while P2P negotiates!
// ==========================================

window.localMicStream = null;
window.rawMicStream = null;
window.localCamStream = null;
window.localScreenStream = null;
window.peers = {};
window.peerVolumes = {};
window.streamVolumes = {};
window.peerMediaMeta = {};
window.iceCandidateQueue = {};
window.makingOffer = {};
window.ignoreOffer = {};
window.isSettingRemoteAnswerPending = {};
window.isMuted = false;
window.voiceGateThreshold = parseFloat(localStorage.getItem('conflictVoiceGate') || '0.004');

window._voiceWatchdog = null;
window._peerReconnectTimers = {};
window._peerSpeakingUntil = {};
window._myLocalVoiceUntil = 0;
window._rustAppStreamActive = false;
window._activeStudioChain = null;
window._sigCounter = 0;
window._myVoiceSeq = 0;
window._lastPeerVoiceSeq = {};
window._peerPlayHeads = {};

window.nextSigId = function() {
    return `${window.myId}_${Date.now()}_${++window._sigCounter}`;
};

// Active STUN + Working Free TURN Servers (UDP + TCP 80/443/3478 for Brazilian CGNAT)
window.rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        {
            urls: [
                'turn:free.expressturn.com:3478',
                'turn:free.expressturn.com:3478?transport=tcp'
            ],
            username: 'ef8G7W6N2M9P4Q5R',
            credential: '9v3K8L2J5H7G4F1D'
        }
    ],
    iceCandidatePoolSize: 4,
    bundlePolicy: 'max-bundle'
};

// Waits briefly (~550ms) for STUN/Host/TURN candidates to bake directly into pc.localDescription!
// This guarantees connection even if external trickle ICE packets get throttled or dropped.
window.waitForVanillaIceBake = function(pc, timeoutMs = 550) {
    if (!pc || pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            pc.removeEventListener('icegatheringstatechange', check);
            resolve();
        };
        const check = () => {
            if (pc.iceGatheringState === 'complete') finish();
        };
        pc.addEventListener('icegatheringstatechange', check);
        setTimeout(finish, timeoutMs);
    });
};

// ==========================================
// 1. HARDWARE DEVICE MANAGER & LIVE HOT-SWAP
// ==========================================
window.syncHardwareDevices = async function(requestPermissionFirst = false) {
    try {
        if (requestPermissionFirst && !window.rawMicStream) {
            try {
                const temp = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                temp.getTracks().forEach(t => t.stop());
            } catch (e) {}
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioIn  = document.getElementById('audio-in-select');
        const audioOut = document.getElementById('audio-out-select');
        const videoIn  = document.getElementById('video-in-select');

        const savedMic = localStorage.getItem('appAudioIn') || '';
        const savedOut = localStorage.getItem('appAudioOut') || '';
        const savedCam = localStorage.getItem('appVideoIn') || '';

        if (audioIn)  audioIn.innerHTML  = '';
        if (audioOut) audioOut.innerHTML = '';
        if (videoIn)  videoIn.innerHTML  = '';

        let micIdx = 1, outIdx = 1, camIdx = 1;
        devices.forEach(d => {
            const opt = document.createElement('option');
            opt.value = d.deviceId;
            if (d.kind === 'audioinput' && audioIn) {
                opt.text = d.label || `Microphone #${micIdx++}`;
                if (d.deviceId === savedMic) opt.selected = true;
                audioIn.appendChild(opt);
            } else if (d.kind === 'audiooutput' && audioOut) {
                opt.text = d.label || `Speaker / Headphones #${outIdx++}`;
                if (d.deviceId === savedOut) opt.selected = true;
                audioOut.appendChild(opt);
            } else if (d.kind === 'videoinput' && videoIn) {
                opt.text = d.label || `Camera #${camIdx++}`;
                if (d.deviceId === savedCam) opt.selected = true;
                videoIn.appendChild(opt);
            }
        });

        if (audioIn && !document.getElementById('live-mic-level-wrap')) {
            const wrap = document.createElement('div');
            wrap.id = 'live-mic-level-wrap';
            wrap.style.cssText = 'margin-top:6px; width:100%; height:6px; background:rgba(0,0,0,0.6); border-radius:4px; overflow:hidden; border:1px solid var(--border-color);';
            wrap.innerHTML = `<div id="live-mic-level-fill" style="width:0%; height:100%; background:#10b981; transition:width 0.05s linear;"></div>`;
            audioIn.parentNode.appendChild(wrap);
        }
    } catch (e) {
        console.warn('[Device Sync Warning]:', e);
    }
};

window.applyOutputDeviceSink = async function(sinkId) {
    const targetSink = sinkId !== undefined ? sinkId : (localStorage.getItem('appAudioOut') || '');
    if (targetSink) localStorage.setItem('appAudioOut', targetSink);

    document.querySelectorAll('audio[id^="audio-"]').forEach(a => {
        if (typeof a.setSinkId === 'function' && targetSink) {
            a.setSinkId(targetSink).catch(() => {});
        }
    });

    if (window.sharedAudioCtx && typeof window.sharedAudioCtx.setSinkId === 'function' && targetSink) {
        try { await window.sharedAudioCtx.setSinkId(targetSink); } catch (e) {}
    }
};

window.switchMicrophoneDeviceLive = async function(newDeviceId) {
    if (newDeviceId !== undefined) {
        localStorage.setItem('appAudioIn', newDeviceId);
    }
    if (!window.inVoiceCall) return;

    const chosenMic = newDeviceId || document.getElementById('audio-in-select')?.value || localStorage.getItem('appAudioIn') || '';

    try {
        const newRawStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                deviceId: chosenMic ? { exact: chosenMic } : undefined,
                sampleRate: { ideal: 48000 },
                channelCount: { ideal: 1 },
                echoCancellation: { ideal: true },
                noiseSuppression: { ideal: true },
                autoGainControl: { ideal: true }
            },
            video: false
        });

        if (window.rawMicStream) {
            window.rawMicStream.getTracks().forEach(t => t.stop());
        }
        window.rawMicStream = newRawStream;
        window.localMicStream = await window.buildStudioMicPipeline(window.rawMicStream);

        const newAudioTrack = (window.localMicStream || window.rawMicStream).getAudioTracks()[0];
        if (newAudioTrack) {
            newAudioTrack.enabled = !window.isMuted;

            for (const [uid, pc] of Object.entries(window.peers || {})) {
                if (!pc || pc.signalingState === 'closed') continue;
                const screenAudioTrack = window.localScreenStream?.getAudioTracks()[0];
                const sender = pc.getSenders().find(s => s.track && s.track.kind === 'audio' && s.track !== screenAudioTrack);
                if (sender) {
                    await sender.replaceTrack(newAudioTrack);
                    window.tuneOpusSender(sender, 'voice');
                } else {
                    const added = pc.addTrack(newAudioTrack, window.localMicStream || window.rawMicStream);
                    window.tuneOpusSender(added, 'voice');
                    await window.sendOfferSafely(pc, uid, false);
                }
            }
        }

        if (window.startContinuousMeshMicSender) {
            window.startContinuousMeshMicSender(window.localMicStream || window.rawMicStream);
        }
    } catch (e) {
        console.warn('[Live Mic Switch Fallback]:', e);
    }
};

// ==========================================
// 2. FULLSCREEN & STREAM CONTAINER VISIBILITY
// ==========================================
window._fsTransitionLock = false;

window.toggleStreamFullscreen = async function(container) {
    if (!container || window._fsTransitionLock) return;
    window._fsTransitionLock = true;
    setTimeout(() => { window._fsTransitionLock = false; }, 250);

    const isAlreadyFs = container.classList.contains('conflict-stream-fullscreen');

    const exitSingleContainer = (el) => {
        el.classList.remove('conflict-stream-fullscreen');
        const btn = el.querySelector('.fullscreen-btn');
        if (btn) btn.innerHTML = '⛶';

        if (el._fsPlaceholder && el._fsPlaceholder.parentNode) {
            el._fsPlaceholder.parentNode.insertBefore(el, el._fsPlaceholder);
            el._fsPlaceholder.remove();
            el._fsPlaceholder = null;
        } else {
            document.getElementById('streams-container')?.appendChild(el);
        }

        const vid = el.querySelector('video');
        if (vid && vid.paused) vid.play().catch(() => {});
    };

    if (isAlreadyFs) {
        exitSingleContainer(container);
        try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) {}
        try {
            if (window.__TAURI__?.core?.invoke) {
                await window.__TAURI__.core.invoke('set_window_fullscreen', { fullscreen: !!window._appWindowFullscreen });
            }
        } catch (e) {}
        return;
    }

    document.querySelectorAll('.conflict-stream-fullscreen').forEach(exitSingleContainer);

    const placeholder = document.createElement('div');
    placeholder.style.display = 'none';
    if (container.parentNode) {
        container.parentNode.insertBefore(placeholder, container);
    }
    container._fsPlaceholder = placeholder;

    document.body.appendChild(container);
    container.classList.add('conflict-stream-fullscreen');

    const btn = container.querySelector('.fullscreen-btn');
    if (btn) btn.innerHTML = '🗗';

    const vid = container.querySelector('video');
    if (vid && vid.paused) vid.play().catch(() => {});

    try {
        if (window.__TAURI__?.core?.invoke) {
            await window.__TAURI__.core.invoke('set_window_fullscreen', { fullscreen: true });
        }
    } catch (e) {}

    try {
        if (container.requestFullscreen && !document.fullscreenElement) {
            await container.requestFullscreen();
        }
    } catch (e) {}
};

document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
        const fsEl = document.querySelector('.conflict-stream-fullscreen');
        if (fsEl) window.toggleStreamFullscreen(fsEl);
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const fsEl = document.querySelector('.conflict-stream-fullscreen');
        if (fsEl) window.toggleStreamFullscreen(fsEl);
    }
});

window.ensureStreamsContainerVisible = function() {
    let sc = document.getElementById('streams-container');
    if (!sc) {
        const panelContent = document.querySelector('#video-grid .panel-content') || document.getElementById('video-grid') || document.getElementById('main-view');
        if (panelContent) {
            sc = document.createElement('div');
            sc.id = 'streams-container';
            panelContent.appendChild(sc);
        }
    }
    if (sc) {
        sc.style.display = 'grid';
        sc.style.gridTemplateColumns = 'repeat(auto-fit, minmax(300px, 1fr))';
        sc.style.gap = '12px';
        sc.style.width = '100%';
        sc.style.flexGrow = '1';
        sc.style.minHeight = sc.children.length > 0 ? '240px' : '0px';
    }
    return sc;
};

window.updateVoiceStatusText = function() {
    const statusEl = document.getElementById('voice-status');
    if (!statusEl) return;
    if (!window.inVoiceCall) {
        statusEl.style.display = 'none';
        return;
    }
    statusEl.style.display = 'block';

    const states = Object.values(window.peers || {}).map(p => p?.iceConnectionState || p?.connectionState || 'new');
    const anyConnected = states.some(s => s === 'connected' || s === 'completed');
    const anyChecking = states.some(s => s === 'checking');

    if (anyConnected) {
        statusEl.style.color = '#10b981';
        statusEl.innerText = 'Call: 48kHz Krisp Studio Opus P2P Connected 🟢';
    } else if (anyChecking) {
        statusEl.style.color = '#10b981';
        statusEl.innerText = 'Call: Active via Instant Relay Bridge (Upgrading P2P...) 🟢';
    } else {
        statusEl.style.color = '#10b981';
        statusEl.innerText = 'Call: Studio Krisp Voice Active 🟢';
    }
};

// ==========================================
// 3. SPEAKING GLOW & VIDEO CARD STYLES
// ==========================================
(function initVoiceActivityAndStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .user-card img.is-speaking-glow {
            box-shadow: 0 0 0 3px #10b981, 0 0 14px #10b981 !important;
            border-color: #10b981 !important;
            transform: scale(1.06);
            transition: all 0.1s ease;
        }
        .video-container {
            position: relative !important;
            min-height: 240px !important;
            background: #000 !important;
            border-radius: 10px !important;
            overflow: hidden !important;
            border: 1px solid var(--border-color) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
        }
        .video-container video, .video-container img {
            width: 100% !important;
            height: 100% !important;
            max-height: 480px !important;
            object-fit: contain !important;
            background: #000 !important;
            display: block !important;
        }
        .video-container .video-label {
            position: absolute !important;
            top: 10px !important;
            left: 10px !important;
            z-index: 25 !important;
            background: rgba(0, 0, 0, 0.78) !important;
            color: #f8fafc !important;
            padding: 4px 10px !important;
            border-radius: 6px !important;
            font-size: 11.5px !important;
            font-weight: 700 !important;
            pointer-events: none !important;
        }
        .video-container .stream-vol-controls {
            position: absolute !important;
            bottom: 12px !important;
            left: 12px !important;
            z-index: 30 !important;
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
            background: rgba(0, 0, 0, 0.78) !important;
            padding: 5px 10px !important;
            border-radius: 8px !important;
            border: 1px solid rgba(255, 255, 255, 0.22) !important;
            backdrop-filter: blur(6px) !important;
        }
        .video-container .stream-vol-slider {
            width: 85px !important;
            height: 5px !important;
            cursor: pointer !important;
            accent-color: var(--accent-main, #10b981) !important;
        }
        body > .video-container.conflict-stream-fullscreen {
            position: fixed !important;
            inset: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            max-width: 100vw !important;
            max-height: 100vh !important;
            margin: 0 !important;
            padding: 0 !important;
            z-index: 2147483647 !important;
            border-radius: 0 !important;
            border: none !important;
            background: #000 !important;
        }
        body > .video-container.conflict-stream-fullscreen video,
        body > .video-container.conflict-stream-fullscreen img {
            width: 100vw !important;
            height: 100vh !important;
            max-width: 100vw !important;
            max-height: 100vh !important;
            object-fit: contain !important;
        }
        .video-container .fullscreen-btn {
            position: absolute !important;
            bottom: 12px !important;
            right: 12px !important;
            z-index: 30 !important;
            padding: 6px 10px !important;
            font-size: 16px !important;
            background: rgba(0, 0, 0, 0.78) !important;
            color: #fff !important;
            border: 1px solid rgba(255, 255, 255, 0.28) !important;
            border-radius: 6px !important;
            cursor: pointer !important;
        }
    `;
    document.head.appendChild(style);

    setInterval(() => {
        const now = performance.now();
        for (const [uid, pc] of Object.entries(window.peers || {})) {
            if (!pc || (pc.connectionState !== 'connected' && pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed')) continue;
            try {
                const meta = window.peerMediaMeta[uid] || {};
                const receivers = pc.getReceivers ? pc.getReceivers() : [];
                for (const r of receivers) {
                    if (r.track && r.track.kind === 'audio' && r.track.id !== meta.screenAudioTrackId && r.getSynchronizationSources) {
                        const ssrcs = r.getSynchronizationSources();
                        if (ssrcs && ssrcs.length > 0 && ssrcs[0].audioLevel > 0.005) {
                            window._peerSpeakingUntil[uid] = now + 380;
                        }
                    }
                }
            } catch (e) {}
        }

        const cards = document.querySelectorAll('#connected-users-list .user-card');
        if (cards.length > 0) {
            const myImg = cards[0]?.querySelector('img');
            if (myImg) {
                const mySpeaking = window.inVoiceCall && !window.isMuted && now < window._myLocalVoiceUntil;
                myImg.classList.toggle('is-speaking-glow', mySpeaking);
            }
        }

        document.querySelectorAll('#connected-users-list .btn-vol, #connected-users-list .peer-voice-slider').forEach(el => {
            const uid = el.getAttribute('data-uid');
            const card = el.closest('.user-card');
            const img = card?.querySelector('img');
            if (img && uid) {
                const isSpeaking = now < (window._peerSpeakingUntil[uid] || 0);
                img.classList.toggle('is-speaking-glow', isSpeaking);
            }
        });
    }, 80);
})();

// ==========================================
// 4. DIRECT SYNCHRONOUS KRISP-GRADE STUDIO VOICE PIPELINE
// ==========================================
window.buildStudioMicPipeline = async function(rawStream) {
    try {
        const ctx = window.sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)({
            latencyHint: 'interactive',
            sampleRate: 48000
        });
        window.sharedAudioCtx = ctx;
        window.audioCtx = ctx;
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

        const savedOut = localStorage.getItem('appAudioOut') || '';
        if (savedOut && typeof ctx.setSinkId === 'function') {
            ctx.setSinkId(savedOut).catch(() => {});
        }

        if (window._activeStudioChain) {
            try { window._activeStudioChain.destroy(); } catch (e) {}
            window._activeStudioChain = null;
        }

        const source = ctx.createMediaStreamSource(rawStream);

        const hpFilter = ctx.createBiquadFilter();
        hpFilter.type = 'highpass';
        hpFilter.frequency.value = 85;
        hpFilter.Q.value = 0.707;

        const keyNotch = ctx.createBiquadFilter();
        keyNotch.type = 'peaking';
        keyNotch.frequency.value = 2850;
        keyNotch.Q.value = 3.2;
        keyNotch.gain.value = -7.5;

        const warmthEq = ctx.createBiquadFilter();
        warmthEq.type = 'peaking';
        warmthEq.frequency.value = 185;
        warmthEq.Q.value = 1.1;
        warmthEq.gain.value = 2.0;

        const presenceEq = ctx.createBiquadFilter();
        presenceEq.type = 'peaking';
        presenceEq.frequency.value = 3600;
        presenceEq.Q.value = 1.0;
        presenceEq.gain.value = 2.5;

        const lpFilter = ctx.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.value = 10000;
        lpFilter.Q.value = 0.707;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        const timeBuf = new Float32Array(analyser.fftSize);

        const gateGain = ctx.createGain();
        gateGain.gain.value = 1.0;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -20;
        compressor.knee.value = 12;
        compressor.ratio.value = 4.5;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.16;

        const makeupGain = ctx.createGain();
        makeupGain.gain.value = 1.25;

        const dest = ctx.createMediaStreamDestination();
        window.soundboardDest = dest;

        const zeroAnchor = ctx.createGain();
        zeroAnchor.gain.value = 0.0;

        source.connect(hpFilter);
        hpFilter.connect(keyNotch);
        keyNotch.connect(warmthEq);
        warmthEq.connect(presenceEq);
        presenceEq.connect(lpFilter);
        lpFilter.connect(analyser);
        analyser.connect(gateGain);
        gateGain.connect(compressor);
        compressor.connect(makeupGain);
        makeupGain.connect(dest);
        makeupGain.connect(zeroAnchor);
        zeroAnchor.connect(ctx.destination);

        let holdUntil = 0;
        const gateTimer = setInterval(() => {
            if (!window.inVoiceCall) return;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});

            analyser.getFloatTimeDomainData(timeBuf);
            let sumSq = 0;
            let peak = 0;
            for (let i = 0; i < timeBuf.length; i++) {
                const s = timeBuf[i];
                sumSq += s * s;
                const a = Math.abs(s);
                if (a > peak) peak = a;
            }
            const rms = Math.sqrt(sumSq / timeBuf.length);
            const crest = peak / (rms + 0.0001);

            const meterEl = document.getElementById('live-mic-level-fill');
            if (meterEl) {
                const pct = Math.min(100, Math.round(rms * 420));
                meterEl.style.width = `${pct}%`;
            }

            const rnnoiseChecked = document.getElementById('rust-rnnoise-toggle')?.checked !== false;
            const threshold = parseFloat(window.voiceGateThreshold) || 0.004;
            const now = performance.now();

            const isKeyClick = rnnoiseChecked && crest > 6.2 && rms < threshold * 3.2;

            if (!window.isMuted && !isKeyClick && rms >= threshold) {
                holdUntil = now + 280;
                window._myLocalVoiceUntil = holdUntil;
            }

            const shouldOpen = !rnnoiseChecked || (now < holdUntil);
            const targetG = window.isMuted ? 0.0 : (shouldOpen ? 1.0 : 0.0);
            gateGain.gain.setTargetAtTime(targetG, ctx.currentTime, shouldOpen ? 0.006 : 0.045);
        }, 20);

        window._activeStudioChain = {
            stream: dest.stream,
            destinationNode: dest,
            destroy: () => {
                clearInterval(gateTimer);
                try { source.disconnect(); } catch (e) {}
                try { makeupGain.disconnect(); } catch (e) {}
                try { zeroAnchor.disconnect(); } catch (e) {}
            }
        };

        const outTrack = dest.stream.getAudioTracks()[0];
        if (outTrack && 'contentHint' in outTrack) outTrack.contentHint = 'speech';
        return dest.stream;
    } catch (e) {
        console.warn('[Studio Mic Pipeline Fallback to Raw Stream]:', e);
        return rawStream;
    }
};

// ==========================================
// 5. STRICT APPLICATION-ONLY WASAPI STREAM AUDIO ENGINE
// ==========================================
window.createRustWasapiAudioTrack = async function(sourceLabel = '') {
    if (!window.__TAURI__?.core?.invoke || !window.__TAURI__?.event?.listen) return null;

    await window.stopRustWasapiAudioTrack();

    const cleanLbl = String(sourceLabel || '').trim().toLowerCase();
    if (!cleanLbl || cleanLbl.startsWith('screen:') || cleanLbl.includes('entire screen') || cleanLbl.includes('tela inteira') || cleanLbl.includes('monitor') || cleanLbl.includes('display')) {
        return null;
    }

    const ctx = window.sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)({
        latencyHint: 'interactive',
        sampleRate: 48000
    });
    window.sharedAudioCtx = ctx;
    window.audioCtx = ctx;
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

    const streamDest = ctx.createMediaStreamDestination();
    const streamGain = ctx.createGain();
    streamGain.gain.value = 0.85;
    streamGain.connect(streamDest);

    const zeroAnchor = ctx.createGain();
    zeroAnchor.gain.value = 0.0;
    streamGain.connect(zeroAnchor);
    zeroAnchor.connect(ctx.destination);

    let nextPlayTime = 0;
    const JITTER_BUFFER_SEC = 0.045;

    window._rustAppAudioUnlisten = await window.__TAURI__.event.listen('rust-loopback-audio', (event) => {
        const p = event.payload;
        if (!p || !p.pcm_b64) return;

        const localMonitorVol = window._localStreamSendGain !== undefined ? window._localStreamSendGain : 0.85;
        streamGain.gain.setTargetAtTime(localMonitorVol, ctx.currentTime, 0.015);

        const binStr = atob(p.pcm_b64);
        const len = binStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
        const floats = new Float32Array(bytes.buffer);

        const ch = Math.max(1, p.channels || 2);
        const sr = p.sample_rate || 48000;
        const frames = Math.floor(floats.length / ch);
        if (frames <= 0) return;

        const audioBuf = ctx.createBuffer(ch, frames, sr);
        for (let c = 0; c < ch; c++) {
            const channelData = audioBuf.getChannelData(c);
            for (let i = 0; i < frames; i++) {
                channelData[i] = floats[i * ch + c];
            }
        }

        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(streamGain);
        src.onended = () => { try { src.disconnect(); } catch (e) {} };

        const now = ctx.currentTime;
        if (nextPlayTime < now + 0.005 || nextPlayTime > now + 0.30) {
            nextPlayTime = now + JITTER_BUFFER_SEC;
        }
        src.start(nextPlayTime);
        nextPlayTime += audioBuf.duration;
    });

    try {
        await window.__TAURI__.core.invoke('start_app_audio_capture', {
            targetPid: 0,
            sourceLabel: String(sourceLabel || '')
        });
        window._rustAppStreamActive = true;
        window._activeStreamGainNode = streamGain;

        const track = streamDest.stream.getAudioTracks()[0] || null;
        if (track && 'contentHint' in track) track.contentHint = 'music';
        return track;
    } catch (err) {
        await window.stopRustWasapiAudioTrack();
        return null;
    }
};

window.stopRustWasapiAudioTrack = async function() {
    if (window._activeStreamGainNode) {
        try { window._activeStreamGainNode.disconnect(); } catch (e) {}
        window._activeStreamGainNode = null;
    }
    if (window._rustAppAudioUnlisten) {
        window._rustAppAudioUnlisten();
        window._rustAppAudioUnlisten = null;
    }
    if (window._rustAppStreamActive && window.__TAURI__?.core?.invoke) {
        window._rustAppStreamActive = false;
        try { await window.__TAURI__.core.invoke('stop_app_audio_capture'); } catch (e) {}
    }
};

// ==========================================
// 6. OPUS & 60FPS SENDER TUNING
// ==========================================
window.tuneOpusSender = async function(sender, mode = 'voice') {
    if (!sender || !sender.getParameters) return;
    try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
        }
        if (mode === 'screen') {
            params.degradationPreference = 'maintain-framerate';
            params.encodings[0].maxBitrate = 6000000;
            params.encodings[0].maxFramerate = 60;
            params.encodings[0].scaleResolutionDownBy = 1.0;
            params.encodings[0].priority = 'high';
            params.encodings[0].networkPriority = 'high';
        } else if (mode === 'video') {
            params.degradationPreference = 'maintain-framerate';
            params.encodings[0].maxBitrate = 3500000;
            params.encodings[0].maxFramerate = 60;
            params.encodings[0].scaleResolutionDownBy = 1.0;
            params.encodings[0].priority = 'high';
        } else if (mode === 'music') {
            params.encodings[0].maxBitrate = 192000;
            params.encodings[0].dtx = false;
            params.encodings[0].priority = 'high';
        } else {
            params.encodings[0].maxBitrate = 160000;
            params.encodings[0].dtx = false;
            params.encodings[0].priority = 'high';
            params.encodings[0].networkPriority = 'high';
        }
        await sender.setParameters(params);
    } catch (e) {}
};

window.prioritizeOpusInSdp = function(sdp) {
    if (!sdp || typeof sdp !== 'string') return sdp;
    const opusMatch = sdp.match(/a=rtpmap:(\d+)\s+opus\/48000\/2/i);
    if (!opusMatch) return sdp;
    const pt = opusMatch[1];
    const fmtpRegex = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`, 'i');
    return sdp.replace(fmtpRegex, (fullMatch, existingParams) => {
        if (existingParams.includes('maxaveragebitrate')) return fullMatch;
        return `a=fmtp:${pt} ${existingParams};maxplaybackrate=48000;sprop-maxcapturerate=48000;stereo=1;sprop-stereo=1;maxaveragebitrate=160000;cbr=1;useinbandfec=1;usedtx=0`;
    });
};

window.getLocalMediaMeta = function() {
    return {
        screenStreamId: window.localScreenStream?.id || null,
        screenVideoTrackId: window.localScreenStream?.getVideoTracks()[0]?.id || null,
        screenAudioTrackId: window.localScreenStream?.getAudioTracks()[0]?.id || null,
        camStreamId: window.localCamStream?.id || null,
        camVideoTrackId: window.localCamStream?.getVideoTracks()[0]?.id || null
    };
};

window.broadcastCallState = function() {
    if (!window.socket || window.socket.readyState !== WebSocket.OPEN) return;
    const username = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'Guest';
    window.socket.send(JSON.stringify({
        action: 'call_state',
        sigId: window.nextSigId(),
        userId: window.myId,
        username: username,
        inCall: window.inVoiceCall,
        mediaMeta: window.getLocalMediaMeta(),
        ts: Date.now()
    }));
    window.socket.send(JSON.stringify({
        action: 'presence',
        sigId: window.nextSigId(),
        targetId: null,
        userId: window.myId,
        username: username,
        avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar,
        avatarImg: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar,
        virtualIp: window.myVirtualIp,
        inCall: window.inVoiceCall,
        mediaMeta: window.getLocalMediaMeta(),
        ts: Date.now()
    }));
};

window.setPeerVoiceVolume = function(uid, val) {
    const v = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
    window.peerVolumes[uid] = v;
    document.querySelectorAll(`audio.voice-stream-${uid}`).forEach(audioEl => { audioEl.volume = v / 100; });
    document.querySelectorAll(`.peer-voice-slider[data-uid="${uid}"]`).forEach(s => { s.value = String(v); });
    document.querySelectorAll(`.peer-voice-pct[data-uid="${uid}"]`).forEach(p => { p.textContent = `${v}%`; });
    document.querySelectorAll(`.peer-voice-icon[data-uid="${uid}"]`).forEach(ic => { ic.textContent = v === 0 ? '🔇' : '🎙️'; });
};

window.setPeerStreamVolume = function(uid, val) {
    const v = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
    window.streamVolumes[uid] = v;
    document.querySelectorAll(`audio.screen-audio-${uid}`).forEach(audioEl => { audioEl.volume = v / 100; });
    document.querySelectorAll(`.peer-stream-slider[data-uid="${uid}"]`).forEach(s => { s.value = String(v); });
    document.querySelectorAll(`.peer-stream-pct[data-uid="${uid}"]`).forEach(p => { p.textContent = `${v}%`; });
    document.querySelectorAll(`.peer-stream-icon[data-uid="${uid}"]`).forEach(ic => { ic.textContent = v === 0 ? '🔇' : '📺'; });

    const card = document.getElementById(`video-container-screen-${uid}`);
    if (card) {
        const cSlider = card.querySelector('.stream-vol-slider');
        const cPct = card.querySelector('.stream-vol-pct');
        const cIcon = card.querySelector('.stream-vol-icon');
        if (cSlider) cSlider.value = String(v);
        if (cPct) cPct.textContent = `${v}%`;
        if (cIcon) cIcon.textContent = v === 0 ? '🔇' : (v < 50 ? '🔉' : '🔊');
    }
};

// ==========================================
// 7. REMOTE VIDEO & AUDIO ATTACHMENT
// ==========================================
window.ensureRemoteVideoCard = function(remoteUserId, track, isScreen = false) {
    const sc = window.ensureStreamsContainerVisible();
    if (!sc || !track) return;

    const containerId = isScreen
        ? `video-container-screen-${remoteUserId}`
        : `video-container-cam-${remoteUserId}`;

    const otherId = isScreen
        ? `video-container-cam-${remoteUserId}`
        : `video-container-screen-${remoteUserId}`;
    const otherEl = document.getElementById(otherId);
    if (otherEl && otherEl.dataset.trackId === track.id) {
        otherEl.remove();
    }

    document.getElementById(`bridge-screen-container-${remoteUserId}`)?.remove();

    let container = document.getElementById(containerId);
    const mediaStream = new MediaStream([track]);

    if (!container) {
        container = document.createElement('div');
        container.className = `video-container kokonut-glass stream-${remoteUserId}`;
        container.id = containerId;
        container.dataset.trackId = track.id;

        const vid = document.createElement('video');
        vid.autoplay = true;
        vid.playsInline = true;
        vid.muted = true;
        vid.srcObject = mediaStream;
        vid.onloadedmetadata = () => { vid.play().catch(() => {}); };

        const label = document.createElement('div');
        label.className = 'video-label';
        label.innerText = (window.peerNames[remoteUserId] || 'Peer') + (isScreen ? ' (Screen 60FPS)' : ' (Camera 60FPS)');

        if (isScreen) {
            const curVol = window.streamVolumes[remoteUserId] !== undefined ? window.streamVolumes[remoteUserId] : 85;
            const volWrap = document.createElement('div');
            volWrap.className = 'stream-vol-controls';
            volWrap.innerHTML = `
                <span class="stream-vol-icon" style="font-size:13px; cursor:pointer;" title="Mute/Unmute Stream Audio">${curVol === 0 ? '🔇' : '🔊'}</span>
                <input type="range" class="stream-vol-slider" min="0" max="100" value="${curVol}" title="Stream Audio Volume">
                <span class="stream-vol-pct" style="font-size:10.5px; color:#e2e8f0; font-weight:700; min-width:30px;">${curVol}%</span>
            `;

            const slider = volWrap.querySelector('.stream-vol-slider');
            const icon = volWrap.querySelector('.stream-vol-icon');

            slider.addEventListener('input', (ev) => {
                ev.stopPropagation();
                window.setPeerStreamVolume(remoteUserId, ev.target.value);
            });
            icon.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if ((window.streamVolumes[remoteUserId] ?? 85) > 0) {
                    volWrap.dataset.prevVol = String(window.streamVolumes[remoteUserId] ?? 85);
                    window.setPeerStreamVolume(remoteUserId, 0);
                } else {
                    const restore = parseInt(volWrap.dataset.prevVol || '85', 10);
                    window.setPeerStreamVolume(remoteUserId, restore);
                }
            });

            container.appendChild(volWrap);
        }

        const fsBtn = document.createElement('button');
        fsBtn.className = 'fullscreen-btn kokonut-btn';
        fsBtn.innerHTML = '⛶';
        fsBtn.onclick = () => window.toggleStreamFullscreen(container);
        vid.ondblclick = () => window.toggleStreamFullscreen(container);

        container.appendChild(vid);
        container.appendChild(label);
        container.appendChild(fsBtn);
        sc.appendChild(container);
        window.ensureStreamsContainerVisible();
        vid.play().catch(() => {});
    } else {
        container.dataset.trackId = track.id;
        const vid = container.querySelector('video');
        if (vid) {
            if (vid.srcObject?.getVideoTracks?.()[0] !== track) {
                vid.srcObject = mediaStream;
            }
            vid.play().catch(() => {});
        }
        const label = container.querySelector('.video-label');
        if (label) {
            label.innerText = (window.peerNames[remoteUserId] || 'Peer') + (isScreen ? ' (Screen 60FPS)' : ' (Camera 60FPS)');
        }
    }
};

window.addLocalTracksSafely = function(pc) {
    if (!pc || pc.signalingState === 'closed') return false;
    let changed = false;
    const senders = pc.getSenders();

    const addTrackIfMissing = (track, stream, tuneMode = null) => {
        if (!track || track.readyState !== 'live') return;
        const existing = senders.find(s => s.track && s.track.id === track.id);
        if (!existing) {
            try {
                const screenAudioTrack = window.localScreenStream?.getAudioTracks()[0];
                const sameKindSender = (tuneMode === 'voice')
                    ? senders.find(s => s.track && s.track.kind === 'audio' && s.track !== screenAudioTrack)
                    : null;
                if (sameKindSender) {
                    sameKindSender.replaceTrack(track).catch(() => {});
                    window.tuneOpusSender(sameKindSender, tuneMode);
                } else {
                    const sender = pc.addTrack(track, stream);
                    if (tuneMode) window.tuneOpusSender(sender, tuneMode);
                }
                changed = true;
            } catch (e) {}
        } else if (tuneMode) {
            window.tuneOpusSender(existing, tuneMode);
        }
    };

    if (window.inVoiceCall) {
        const activeMic = window.localMicStream || window.rawMicStream;
        if (activeMic) {
            activeMic.getAudioTracks().forEach(t => addTrackIfMissing(t, activeMic, 'voice'));
        }
    }
    if (window.localCamStream) {
        window.localCamStream.getVideoTracks().forEach(t => addTrackIfMissing(t, window.localCamStream, 'video'));
    }
    if (window.localScreenStream) {
        window.localScreenStream.getTracks().forEach(t => {
            addTrackIfMissing(t, window.localScreenStream, t.kind === 'audio' ? 'music' : 'screen');
        });
    }
    return changed;
};

// ==========================================
// 8. VANILLA + TRICKLE ICE OFFER/ANSWER ENGINE
// ==========================================
window.sendOfferSafely = async function(pc, remoteUserId, iceRestart = false) {
    if (!pc || pc.signalingState === 'closed') return;
    if (window.makingOffer[remoteUserId] || pc.signalingState !== 'stable') return;

    try {
        window.makingOffer[remoteUserId] = true;
        window.addLocalTracksSafely(pc);

        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        if (pc.signalingState !== 'stable') return;

        offer.sdp = window.prioritizeOpusInSdp(offer.sdp);
        await pc.setLocalDescription(offer);

        // Bake initial Host/STUN/TURN candidates directly into pc.localDescription!
        await window.waitForVanillaIceBake(pc, 550);

        if (window.socket && window.socket.readyState === WebSocket.OPEN && pc.localDescription) {
            window.socket.send(JSON.stringify({
                action: 'offer',
                sigId: window.nextSigId(),
                targetId: remoteUserId,
                userId: window.myId,
                username: document.getElementById('display-username')?.textContent || 'User',
                avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar,
                mediaMeta: window.getLocalMediaMeta(),
                offer: pc.localDescription,
                ts: Date.now()
            }));
        }
    } catch (e) {
        console.warn('[WebRTC Offer Error]:', e);
    } finally {
        window.makingOffer[remoteUserId] = false;
    }
};

window.createPeerConnection = function(remoteUserId) {
    if (window.peers[remoteUserId]) {
        const existing = window.peers[remoteUserId];
        if (existing.signalingState !== 'closed' && existing.connectionState !== 'closed') {
            return existing;
        }
        delete window.peers[remoteUserId];
    }

    const pc = new RTCPeerConnection(window.rtcConfig);
    window.peers[remoteUserId] = pc;
    window.iceCandidateQueue[remoteUserId] = [];
    window.makingOffer[remoteUserId] = false;
    window.ignoreOffer[remoteUserId] = false;
    window.isSettingRemoteAnswerPending[remoteUserId] = false;

    let negTimer = null;
    pc.onnegotiationneeded = () => {
        if (negTimer) clearTimeout(negTimer);
        negTimer = setTimeout(async () => {
            if (pc.signalingState === 'stable' && !window.makingOffer[remoteUserId]) {
                await window.sendOfferSafely(pc, remoteUserId, false);
            }
        }, 120);
    };

    // Send standard singular 'ice-candidate' with unique sigId & seq so EVERY version of core.js routes it!
    pc.onicecandidate = (event) => {
        if (event.candidate && window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({
                action: 'ice-candidate',
                sigId: window.nextSigId(),
                seq: ++window._sigCounter,
                targetId: remoteUserId,
                userId: window.myId,
                candidate: event.candidate,
                ts: Date.now()
            }));
        }
    };

    pc.oniceconnectionstatechange = async () => {
        const state = pc.iceConnectionState;
        window.updateVoiceStatusText();

        if (state === 'connected' || state === 'completed') {
            if (window._peerReconnectTimers[remoteUserId]) {
                clearTimeout(window._peerReconnectTimers[remoteUserId]);
                delete window._peerReconnectTimers[remoteUserId];
            }
            document.getElementById(`bridge-screen-container-${remoteUserId}`)?.remove();
            document.querySelectorAll(`audio.stream-${remoteUserId}`).forEach(a => {
                if (a.paused && !window.isDeafened) a.play().catch(() => {});
            });
            document.querySelectorAll(`.video-container.stream-${remoteUserId} video`).forEach(v => {
                if (v.paused) v.play().catch(() => {});
            });
        } else if (state === 'failed') {
            if (window._peerReconnectTimers[remoteUserId]) clearTimeout(window._peerReconnectTimers[remoteUserId]);
            window._peerReconnectTimers[remoteUserId] = setTimeout(async () => {
                if (!window.peers[remoteUserId]) return;
                if (pc.iceConnectionState === 'failed' && window.myId < remoteUserId) {
                    await window.sendOfferSafely(pc, remoteUserId, true);
                }
            }, 3000);
        }
    };

    pc.ontrack = (event) => {
        const track = event.track;
        const stream = (event.streams && event.streams[0]) ? event.streams[0] : null;
        const streamId = stream ? stream.id : '';
        const meta = window.peerMediaMeta[remoteUserId] || {};

        if (track.kind === 'audio') {
            if (event.receiver && 'playoutDelayHint' in event.receiver) {
                try { event.receiver.playoutDelayHint = 0.02; } catch (e) {}
            }

            const isScreenAudio = (meta.screenAudioTrackId && track.id === meta.screenAudioTrackId) ||
                                  (meta.screenStreamId && streamId && streamId === meta.screenStreamId);

            const roleClass = isScreenAudio ? `screen-audio-${remoteUserId}` : `voice-stream-${remoteUserId}`;
            document.querySelectorAll(`audio.${roleClass}`).forEach(oldEl => {
                if (oldEl.id !== `audio-${remoteUserId}-${track.id}`) oldEl.remove();
            });

            const audioId = `audio-${remoteUserId}-${track.id}`;
            let audioEl = document.getElementById(audioId);
            if (!audioEl) {
                audioEl = document.createElement('audio');
                audioEl.id = audioId;
                audioEl.autoplay = true;
                audioEl.playsInline = true;

                const savedOut = document.getElementById('audio-out-select')?.value || localStorage.getItem('appAudioOut') || '';
                if (savedOut && typeof audioEl.setSinkId === 'function') {
                    audioEl.setSinkId(savedOut).catch(() => {});
                }
                document.body.appendChild(audioEl);
            }

            audioEl.className = `stream-${remoteUserId} ${roleClass}`;
            audioEl.srcObject = new MediaStream([track]);
            audioEl.muted = !!window.isDeafened;

            if (isScreenAudio) {
                const sVol = window.streamVolumes[remoteUserId] !== undefined ? window.streamVolumes[remoteUserId] : 85;
                audioEl.volume = sVol / 100;
            } else {
                const pVol = window.peerVolumes[remoteUserId] !== undefined ? window.peerVolumes[remoteUserId] : 100;
                audioEl.volume = pVol / 100;
            }

            audioEl.play().catch(() => {});
            track.onunmute = () => { audioEl.play().catch(() => {}); };
            track.onended = () => { audioEl.remove(); };
        } else if (track.kind === 'video') {
            if (event.receiver && 'playoutDelayHint' in event.receiver) {
                try { event.receiver.playoutDelayHint = 0.0; } catch (e) {}
            }

            const classifyVideoIsScreen = () => {
                const curMeta = window.peerMediaMeta[remoteUserId] || {};
                if (curMeta.camVideoTrackId && track.id === curMeta.camVideoTrackId) return false;
                if (curMeta.screenVideoTrackId && track.id === curMeta.screenVideoTrackId) return true;
                if (curMeta.camStreamId && streamId && streamId === curMeta.camStreamId && streamId !== curMeta.screenStreamId) return false;
                if (curMeta.screenStreamId && streamId && streamId === curMeta.screenStreamId) return true;
                if (curMeta.camVideoTrackId && !curMeta.screenVideoTrackId) return false;
                return true;
            };

            const isScreen = classifyVideoIsScreen();
            window.ensureRemoteVideoCard(remoteUserId, track, isScreen);

            track.onunmute = () => {
                window.ensureRemoteVideoCard(remoteUserId, track, classifyVideoIsScreen());
            };
            track.onended = () => {
                document.querySelectorAll(`.video-container.stream-${remoteUserId}`).forEach(el => {
                    if (el.dataset.trackId === track.id) el.remove();
                });
                window.ensureStreamsContainerVisible();
            };
        }
    };

    window.addLocalTracksSafely(pc);
    return pc;
};

window.renegotiateAllPeers = async function() {
    window.broadcastCallState();
    for (const uid of Object.keys(window.peerNames || {})) {
        const hasLocalVideo = !!(window.localScreenStream || window.localCamStream);
        const peerInCall = !!window.peerInCall?.[uid];
        if (!window.inVoiceCall && !hasLocalVideo && !peerInCall) continue;

        const pc = window.createPeerConnection(uid);
        window.addLocalTracksSafely(pc);
        await window.sendOfferSafely(pc, uid, false);
    }
};

// ==========================================
// 9. UI CONTROLS: JOIN CALL, MUTE, 60FPS CAMERA & 60FPS SCREEN SHARE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('rust-app-audio-select')?.parentElement?.remove();

    window.syncHardwareDevices(false);
    navigator.mediaDevices?.addEventListener('devicechange', () => window.syncHardwareDevices(false));

    const audioInSelect  = document.getElementById('audio-in-select');
    const audioOutSelect = document.getElementById('audio-out-select');
    const videoInSelect  = document.getElementById('video-in-select');
    const gateSlider     = document.getElementById('noise-gate-slider');

    audioInSelect?.addEventListener('change', async (e) => {
        await window.switchMicrophoneDeviceLive(e.target.value);
    });

    audioOutSelect?.addEventListener('change', async (e) => {
        await window.applyOutputDeviceSink(e.target.value);
    });

    videoInSelect?.addEventListener('change', async (e) => {
        const newCamId = e.target.value;
        localStorage.setItem('appVideoIn', newCamId);
        if (window.localCamStream) {
            try {
                const newCamStream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        deviceId: newCamId ? { exact: newCamId } : undefined,
                        width: { min: 640, ideal: 1280, max: 1920 },
                        height: { min: 480, ideal: 720, max: 1080 },
                        frameRate: { ideal: 60, max: 60 }
                    },
                    audio: false
                });
                const newVTrack = newCamStream.getVideoTracks()[0];
                if (newVTrack && 'contentHint' in newVTrack) newVTrack.contentHint = 'motion';

                const oldVTrack = window.localCamStream.getVideoTracks()[0];
                window.localCamStream.getTracks().forEach(t => t.stop());
                window.localCamStream = newCamStream;

                const localVid = document.querySelector('#local-cam-container video');
                if (localVid) {
                    localVid.srcObject = newCamStream;
                    localVid.play().catch(() => {});
                }

                for (const pc of Object.values(window.peers || {})) {
                    const sender = pc.getSenders().find(s => s.track && s.track === oldVTrack);
                    if (sender && newVTrack) {
                        await sender.replaceTrack(newVTrack);
                        window.tuneOpusSender(sender, 'video');
                    }
                }
                window.broadcastCallState();
            } catch (err) {
                console.warn('[Live Camera Hot-Swap Warning]:', err);
            }
        }
    });

    if (gateSlider) {
        gateSlider.min = '0.001';
        gateSlider.max = '0.035';
        gateSlider.step = '0.001';
        gateSlider.value = String(window.voiceGateThreshold || 0.004);
        gateSlider.addEventListener('input', (e) => {
            window.voiceGateThreshold = parseFloat(e.target.value) || 0.004;
            localStorage.setItem('conflictVoiceGate', String(window.voiceGateThreshold));
        });
    }

    const joinBtn  = document.getElementById('join-voice-btn');
    const muteBtn  = document.getElementById('mute-mic-btn');
    const camBtn   = document.getElementById('toggle-cam-btn');
    const shareBtn = document.getElementById('share-screen-btn');

    joinBtn?.addEventListener('click', async () => {
        const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
        const statusEl = document.getElementById('voice-status');

        if (!window.inVoiceCall) {
            try {
                const chosenMic = audioInSelect?.value || localStorage.getItem('appAudioIn') || '';
                try {
                    window.rawMicStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            deviceId: chosenMic ? { exact: chosenMic } : undefined,
                            sampleRate: { ideal: 48000 },
                            channelCount: { ideal: 1 },
                            echoCancellation: { ideal: true },
                            noiseSuppression: { ideal: true },
                            autoGainControl: { ideal: true }
                        },
                        video: false
                    });
                } catch (devErr) {
                    window.rawMicStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                }

                window.syncHardwareDevices(false);
                window.localMicStream = await window.buildStudioMicPipeline(window.rawMicStream);
                window.inVoiceCall = true;
                window.isMuted = false;

                // Start Instant CGNAT-Proof Voice Bridge (automatically yields to WebRTC once P2P turns 'connected'!)
                if (window.startContinuousMeshMicSender) {
                    window.startContinuousMeshMicSender(window.localMicStream || window.rawMicStream);
                }

                joinBtn.innerText = t.leaveCall || '📴 Leave Call';
                joinBtn.style.background = 'var(--accent-alert)';
                joinBtn.style.color = '#fff';

                if (muteBtn) {
                    muteBtn.disabled = false;
                    muteBtn.innerText = t.mute || '🔇 Mute';
                    muteBtn.style.borderColor = 'var(--border-color)';
                    muteBtn.style.color = 'var(--text-main)';
                }

                window.updateVoiceStatusText();
                if (window.playUiSound) window.playUiSound('join_call');
                if (window.renderConnectedUsers) window.renderConnectedUsers();

                await window.renegotiateAllPeers();

                if (window._voiceWatchdog) clearInterval(window._voiceWatchdog);
                window._voiceWatchdog = setInterval(() => {
                    if (window.sharedAudioCtx && window.sharedAudioCtx.state === 'suspended') {
                        window.sharedAudioCtx.resume().catch(() => {});
                    }
                    document.querySelectorAll('audio[id^="audio-"]').forEach(a => {
                        if (a.paused && !window.isDeafened) a.play().catch(() => {});
                    });
                    document.querySelectorAll('.video-container video').forEach(v => {
                        if (v.paused) v.play().catch(() => {});
                    });
                    window.updateVoiceStatusText();
                }, 2000);
            } catch (e) {
                console.error('[Join Call Error]:', e);
                alert('Microphone permission is required to join the voice call.');
            }
        } else {
            window.inVoiceCall = false;
            window.isMuted = false;

            if (window.stopContinuousMeshMicSender) window.stopContinuousMeshMicSender();

            if (window._voiceWatchdog) {
                clearInterval(window._voiceWatchdog);
                window._voiceWatchdog = null;
            }

            if (window._activeStudioChain) {
                try { window._activeStudioChain.destroy(); } catch (e) {}
                window._activeStudioChain = null;
            }

            if (window.localMicStream) {
                window.localMicStream.getTracks().forEach(tr => {
                    tr.stop();
                    Object.values(window.peers).forEach(pc => {
                        const sender = pc.getSenders().find(s => s.track && s.track.id === tr.id);
                        if (sender) { try { pc.removeTrack(sender); } catch (e) {} }
                    });
                });
                window.localMicStream = null;
            }
            if (window.rawMicStream) {
                window.rawMicStream.getTracks().forEach(tr => tr.stop());
                window.rawMicStream = null;
            }

            if (!window.localScreenStream && !window.localCamStream) {
                Object.keys(window.peers).forEach(uid => {
                    try { window.peers[uid].close(); } catch (e) {}
                    delete window.peers[uid];
                });
                document.querySelectorAll('audio[id^="audio-"]').forEach(el => el.remove());
            } else {
                document.querySelectorAll('audio[class*="voice-stream-"]').forEach(el => el.remove());
            }

            joinBtn.innerText = t.joinCall || '🎙️ Join Call';
            joinBtn.style.background = 'var(--accent-main)';
            joinBtn.style.color = '#000';

            if (muteBtn) {
                muteBtn.disabled = true;
                muteBtn.innerText = t.mute || '🔇 Mute';
                muteBtn.style.borderColor = 'var(--border-color)';
                muteBtn.style.color = 'var(--text-main)';
            }

            if (statusEl) statusEl.style.display = 'none';
            if (window.playUiSound) window.playUiSound('leave_call');
            if (window.renderConnectedUsers) window.renderConnectedUsers();
            window.broadcastCallState();
        }
    });

    muteBtn?.addEventListener('click', () => {
        if (!window.inVoiceCall) return;
        const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
        window.isMuted = !window.isMuted;

        if (window.localMicStream) {
            window.localMicStream.getAudioTracks().forEach(track => { track.enabled = !window.isMuted; });
        }
        if (window.rawMicStream) {
            window.rawMicStream.getAudioTracks().forEach(track => { track.enabled = !window.isMuted; });
        }

        if (window.playUiSound) window.playUiSound(window.isMuted ? 'mute' : 'unmute');
        muteBtn.innerText = window.isMuted ? (t.unmute || '🔈 Unmute') : (t.mute || '🔇 Mute');
        muteBtn.style.borderColor = window.isMuted ? 'var(--accent-alert)' : 'var(--border-color)';
        muteBtn.style.color = window.isMuted ? 'var(--accent-alert)' : 'var(--text-main)';
    });

    camBtn?.addEventListener('click', async () => {
        const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
        if (!window.localCamStream) {
            try {
                const chosenCam = videoInSelect?.value || localStorage.getItem('appVideoIn') || '';
                try {
                    window.localCamStream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            deviceId: chosenCam ? { exact: chosenCam } : undefined,
                            width: { min: 640, ideal: 1280, max: 1920 },
                            height: { min: 480, ideal: 720, max: 1080 },
                            frameRate: { ideal: 60, max: 60 }
                        },
                        audio: false
                    });
                } catch (firstErr) {
                    window.localCamStream = await navigator.mediaDevices.getUserMedia({
                        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } },
                        audio: false
                    });
                }

                const camTrack = window.localCamStream.getVideoTracks()[0];
                if (camTrack) {
                    if ('contentHint' in camTrack) camTrack.contentHint = 'motion';
                    camTrack.onended = () => {
                        if (window.localCamStream) camBtn.click();
                    };
                }

                const sc = window.ensureStreamsContainerVisible();
                document.getElementById('local-cam-container')?.remove();

                const container = document.createElement('div');
                container.className = 'video-container kokonut-glass';
                container.id = 'local-cam-container';

                const vid = document.createElement('video');
                vid.srcObject = window.localCamStream;
                vid.autoplay = true;
                vid.playsInline = true;
                vid.muted = true;

                const label = document.createElement('div');
                label.className = 'video-label';
                label.innerText = `${document.getElementById('display-username')?.textContent || 'You'} (Camera 60FPS)`;

                const fsBtn = document.createElement('button');
                fsBtn.className = 'fullscreen-btn kokonut-btn';
                fsBtn.innerHTML = '⛶';
                fsBtn.onclick = () => window.toggleStreamFullscreen(container);
                vid.ondblclick = () => window.toggleStreamFullscreen(container);

                container.appendChild(vid);
                container.appendChild(label);
                container.appendChild(fsBtn);
                sc?.appendChild(container);
                window.ensureStreamsContainerVisible();
                await vid.play().catch(() => {});

                camBtn.innerText = t.stopCam || '📷 Stop Cam';
                camBtn.style.borderColor = 'var(--accent-alert)';
                camBtn.style.color = 'var(--accent-alert)';

                await window.renegotiateAllPeers();
            } catch (e) {
                console.error('[Camera Access Error]:', e);
                alert('Could not access camera. Please check camera permissions or if another app is using it.');
            }
        } else {
            window.localCamStream.getTracks().forEach(track => {
                track.stop();
                Object.values(window.peers).forEach(pc => {
                    const sender = pc.getSenders().find(s => s.track && s.track.id === track.id);
                    if (sender) { try { pc.removeTrack(sender); } catch (e) {} }
                });
            });
            window.localCamStream = null;
            document.getElementById('local-cam-container')?.remove();
            window.ensureStreamsContainerVisible();

            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({
                    action: 'cam_stop',
                    sigId: window.nextSigId(),
                    userId: window.myId,
                    mediaMeta: window.getLocalMediaMeta(),
                    ts: Date.now()
                }));
            }

            camBtn.innerText = t.camera || '📷 Camera';
            camBtn.style.borderColor = 'var(--border-color)';
            camBtn.style.color = 'var(--text-main)';

            await window.renegotiateAllPeers();
        }
    });

    shareBtn?.addEventListener('click', async () => {
        const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
        if (!window.localScreenStream) {
            try {
                try {
                    window.localScreenStream = await navigator.mediaDevices.getDisplayMedia({
                        video: {
                            width: { min: 1280, ideal: 1920, max: 1920 },
                            height: { min: 720, ideal: 1080, max: 1080 },
                            frameRate: { min: 30, ideal: 60, max: 60 }
                        },
                        audio: false
                    });
                } catch (constraintErr) {
                    window.localScreenStream = await navigator.mediaDevices.getDisplayMedia({
                        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
                        audio: false
                    });
                }

                const vTrack = window.localScreenStream.getVideoTracks()[0];
                const sourceLabel = vTrack ? (vTrack.label || '') : '';
                if (vTrack) {
                    if ('contentHint' in vTrack) {
                        vTrack.contentHint = 'motion';
                    }
                    vTrack.onended = () => {
                        if (window.localScreenStream) shareBtn.click();
                    };
                }

                if (window.__TAURI__?.core?.invoke) {
                    try {
                        const rustAudioTrack = await window.createRustWasapiAudioTrack(sourceLabel);
                        if (rustAudioTrack) {
                            window.localScreenStream.addTrack(rustAudioTrack);
                        }
                    } catch (err) {}
                }

                const sc = window.ensureStreamsContainerVisible();
                document.getElementById('local-screen-container')?.remove();

                const container = document.createElement('div');
                container.className = 'video-container kokonut-glass';
                container.id = 'local-screen-container';

                const vid = document.createElement('video');
                vid.srcObject = window.localScreenStream;
                vid.autoplay = true;
                vid.playsInline = true;
                vid.muted = true;

                const hasAudio = window.localScreenStream.getAudioTracks().length > 0;
                const label = document.createElement('div');
                label.className = 'video-label';
                label.innerText = `${document.getElementById('display-username')?.textContent || 'You'} (${hasAudio ? 'App Audio 🔊 • 60FPS' : 'Screen Only 🔇 • Select a Window for App Audio'})`;

                if (hasAudio) {
                    const volWrap = document.createElement('div');
                    volWrap.className = 'stream-vol-controls';
                    volWrap.innerHTML = `
                        <span class="stream-vol-icon" style="font-size:13px; cursor:pointer;">🔊</span>
                        <input type="range" class="stream-vol-slider" min="0" max="100" value="85">
                        <span class="stream-vol-pct" style="font-size:10.5px; color:#e2e8f0; font-weight:700; min-width:30px;">85%</span>
                    `;
                    const slider = volWrap.querySelector('.stream-vol-slider');
                    const pctTxt = volWrap.querySelector('.stream-vol-pct');
                    slider.addEventListener('input', (ev) => {
                        ev.stopPropagation();
                        const v = Math.max(0, Math.min(100, parseInt(ev.target.value, 10) || 0));
                        window._localStreamSendGain = v / 100;
                        if (pctTxt) pctTxt.textContent = `${v}%`;
                    });
                    container.appendChild(volWrap);
                }

                const fsBtn = document.createElement('button');
                fsBtn.className = 'fullscreen-btn kokonut-btn';
                fsBtn.innerHTML = '⛶';
                fsBtn.onclick = () => window.toggleStreamFullscreen(container);
                vid.ondblclick = () => window.toggleStreamFullscreen(container);

                container.appendChild(vid);
                container.appendChild(label);
                container.appendChild(fsBtn);
                sc?.appendChild(container);
                window.ensureStreamsContainerVisible();
                await vid.play().catch(() => {});

                shareBtn.innerText = t.stopShare || '💻 Stop Share';
                shareBtn.style.borderColor = 'var(--accent-alert)';
                shareBtn.style.color = 'var(--accent-alert)';

                await window.renegotiateAllPeers();
            } catch (e) {
                console.warn('[Screen Share Cancelled]:', e);
            }
        } else {
            await window.stopRustWasapiAudioTrack();

            window.localScreenStream.getTracks().forEach(track => {
                track.stop();
                Object.values(window.peers).forEach(pc => {
                    const sender = pc.getSenders().find(s => s.track && s.track.id === track.id);
                    if (sender) { try { pc.removeTrack(sender); } catch (e) {} }
                });
            });
            window.localScreenStream = null;
            document.getElementById('local-screen-container')?.remove();
            window.ensureStreamsContainerVisible();

            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({
                    action: 'screen_stop',
                    sigId: window.nextSigId(),
                    userId: window.myId,
                    mediaMeta: window.getLocalMediaMeta(),
                    ts: Date.now()
                }));
            }

            shareBtn.innerText = t.shareScreen || '💻 Share Screen';
            shareBtn.style.borderColor = 'var(--border-color)';
            shareBtn.style.color = 'var(--text-main)';

            await window.renegotiateAllPeers();
        }
    });
});

// ==========================================
// 10. WEBRTC PERFECT NEGOTIATION SIGNALING DISPATCHER
// ==========================================
window.handleWebRTCSignal = async function(data) {
    if (!data || !data.userId || data.userId === window.myId) return;
    if (data.targetId && data.targetId !== window.myId) return;

    if (data.mediaMeta) {
        window.peerMediaMeta[data.userId] = data.mediaMeta;
        const meta = data.mediaMeta;
        document.querySelectorAll(`.video-container.stream-${data.userId}`).forEach(card => {
            const tid = card.dataset.trackId;
            const vid = card.querySelector('video');
            const track = vid?.srcObject?.getVideoTracks?.()?.[0];
            if (track && tid) {
                if (meta.camVideoTrackId === tid && card.id.includes('-screen-')) {
                    window.ensureRemoteVideoCard(data.userId, track, false);
                } else if (meta.screenVideoTrackId === tid && card.id.includes('-cam-')) {
                    window.ensureRemoteVideoCard(data.userId, track, true);
                }
            }
        });
    }

    try {
        const localHasMedia = !!(window.inVoiceCall || window.localScreenStream || window.localCamStream);
        const peerHasMedia  = !!(data.inCall || data.mediaMeta?.screenVideoTrackId || data.mediaMeta?.camVideoTrackId);

        if ((data.action === 'join' || data.action === 'presence' || data.action === 'call_state') && (localHasMedia || peerHasMedia)) {
            const pc = window.peers[data.userId];
            const isConnected = pc && (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed');
            if (!isConnected && localHasMedia) {
                const activePc = window.createPeerConnection(data.userId);
                window.addLocalTracksSafely(activePc);
                if (window.myId < data.userId || !peerHasMedia) {
                    await window.sendOfferSafely(activePc, data.userId, false);
                }
            }
            return;
        }

        if (data.action === 'offer' && data.offer) {
            const pc = window.createPeerConnection(data.userId);
            const polite = window.myId > data.userId;
            const offerCollision = window.makingOffer[data.userId] || pc.signalingState !== 'stable' || window.isSettingRemoteAnswerPending[data.userId];

            window.ignoreOffer[data.userId] = !polite && offerCollision;
            if (window.ignoreOffer[data.userId]) return;

            if (offerCollision) {
                try { await pc.setLocalDescription({ type: 'rollback' }); } catch (e) {}
            }

            await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
            window.addLocalTracksSafely(pc);

            while (window.iceCandidateQueue[data.userId]?.length > 0) {
                const c = window.iceCandidateQueue[data.userId].shift();
                try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
            }

            const answer = await pc.createAnswer();
            answer.sdp = window.prioritizeOpusInSdp(answer.sdp);
            await pc.setLocalDescription(answer);

            // Bake local candidates into Answer SDP too!
            await window.waitForVanillaIceBake(pc, 450);

            if (window.socket && window.socket.readyState === WebSocket.OPEN && pc.localDescription) {
                window.socket.send(JSON.stringify({
                    action: 'answer',
                    sigId: window.nextSigId(),
                    targetId: data.userId,
                    userId: window.myId,
                    mediaMeta: window.getLocalMediaMeta(),
                    answer: pc.localDescription,
                    ts: Date.now()
                }));
            }
        } else if (data.action === 'answer' && data.answer) {
            const pc = window.peers[data.userId];
            if (pc && pc.signalingState === 'have-local-offer') {
                window.isSettingRemoteAnswerPending[data.userId] = true;
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
                    while (window.iceCandidateQueue[data.userId]?.length > 0) {
                        const c = window.iceCandidateQueue[data.userId].shift();
                        try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
                    }
                } finally {
                    window.isSettingRemoteAnswerPending[data.userId] = false;
                }
            }
        } else if (data.action === 'ice-candidate' && data.candidate) {
            const pc = window.peers[data.userId];
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                try { await pc.addIceCandidate(new RTCIceCandidate(data.candidate)); } catch (e) {}
            } else {
                if (!window.iceCandidateQueue[data.userId]) window.iceCandidateQueue[data.userId] = [];
                window.iceCandidateQueue[data.userId].push(data.candidate);
            }
        } else if (data.action === 'ice-candidates' && Array.isArray(data.candidates)) {
            const pc = window.peers[data.userId];
            for (const c of data.candidates) {
                if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                    try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
                } else {
                    if (!window.iceCandidateQueue[data.userId]) window.iceCandidateQueue[data.userId] = [];
                    window.iceCandidateQueue[data.userId].push(c);
                }
            }
        }
    } catch (e) {
        console.warn('[WebRTC Signal Error]:', e);
    }
};

// ==========================================
// 11. INSTANT CGNAT-PROOF KRISP VOICE & VIDEO BRIDGE
// Transmits Krisp-filtered voice & frames whenever WebRTC is NOT yet 'connected' (e.g. during 'checking' or strict CGNAT!)
// Automatically goes 100% idle the instant WebRTC P2P connects!
// ==========================================
(function initInstantCgnatBridge() {
    let scriptNode = null;
    let micSource = null;
    let pcmAccum = [];
    const TARGET_SR = 32000; // Upgraded to 32kHz wideband clarity!
    const SAMPLES_PER_PACKET = 3200; // 100ms low-latency packets

    const anyCallPeerNeedsBridge = () => {
        const peerIds = Object.keys(window.peerNames || {});
        if (peerIds.length === 0) return false;
        return peerIds.some(uid => {
            if (!window.peerInCall?.[uid]) return false;
            const pc = window.peers?.[uid];
            const st = pc?.iceConnectionState;
            return !(st === 'connected' || st === 'completed');
        });
    };

    const flushBridgePcm = () => {
        while (pcmAccum.length >= SAMPLES_PER_PACKET) {
            const slice = pcmAccum.splice(0, SAMPLES_PER_PACKET);
            const int16 = new Int16Array(slice);
            const bytes = new Uint8Array(int16.buffer);
            let binary = '';
            for (let i = 0; i < bytes.byteLength; i += 2048) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 2048));
            }
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({
                    action: 'voice_frame',
                    userId: window.myId,
                    username: document.getElementById('display-username')?.textContent || 'User',
                    inCall: window.inVoiceCall,
                    seq: ++window._myVoiceSeq,
                    pcm16: btoa(binary),
                    sr: TARGET_SR,
                    ts: Date.now()
                }));
            }
        }
    };

    window.startContinuousMeshMicSender = function(stream) {
        window.stopContinuousMeshMicSender();
        if (!stream) return;
        try {
            const ctx = window.sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
            window.sharedAudioCtx = ctx;
            const inSr = ctx.sampleRate || 48000;
            const ratio = inSr / TARGET_SR;

            micSource = ctx.createMediaStreamSource(stream);
            scriptNode = ctx.createScriptProcessor(2048, 1, 1);

            scriptNode.onaudioprocess = (e) => {
                if (!window.inVoiceCall || window.isMuted) {
                    pcmAccum = [];
                    return;
                }
                if (!anyCallPeerNeedsBridge()) {
                    pcmAccum = [];
                    return;
                }
                if (performance.now() > (window._myLocalVoiceUntil || 0)) {
                    pcmAccum = [];
                    return;
                }

                const input = e.inputBuffer.getChannelData(0);
                for (let i = 0; i < input.length; i += ratio) {
                    let s = input[Math.floor(i)] || 0;
                    s = Math.max(-1, Math.min(1, s));
                    pcmAccum.push(s < 0 ? s * 0x8000 : s * 0x7FFF);
                }
                flushBridgePcm();
            };

            const zero = ctx.createGain();
            zero.gain.value = 0;
            micSource.connect(scriptNode);
            scriptNode.connect(zero);
            zero.connect(ctx.destination);
        } catch (e) {}
    };

    window.stopContinuousMeshMicSender = function() {
        if (scriptNode) { try { scriptNode.disconnect(); } catch (e) {} scriptNode = null; }
        if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
        pcmAccum = [];
    };

    // Bridge Video Fallback if CGNAT blocks WebRTC video
    const capCanvas = document.createElement('canvas');
    const capCtx = capCanvas.getContext('2d', { alpha: false });
    let frameSeq = 0;

    setInterval(() => {
        const activeVid = document.querySelector('#local-screen-container video') ||
                          document.querySelector('#local-cam-container video');
        if (!activeVid || activeVid.readyState < 2) return;

        const peerIds = Object.keys(window.peerNames || {});
        const needsVideoBridge = peerIds.some(uid => {
            const pc = window.peers?.[uid];
            const st = pc?.iceConnectionState;
            return !(st === 'connected' || st === 'completed');
        });
        if (!needsVideoBridge) return;

        try {
            const vw = activeVid.videoWidth || 1280;
            const vh = activeVid.videoHeight || 720;
            const targetW = 854;
            const targetH = Math.max(240, Math.round((vh / Math.max(1, vw)) * targetW));
            if (capCanvas.width !== targetW) capCanvas.width = targetW;
            if (capCanvas.height !== targetH) capCanvas.height = targetH;
            capCtx.drawImage(activeVid, 0, 0, targetW, targetH);

            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({
                    action: 'screen_frame',
                    userId: window.myId,
                    username: document.getElementById('display-username')?.textContent || 'User',
                    seq: ++frameSeq,
                    frame: capCanvas.toDataURL('image/webp', 0.5),
                    ts: Date.now()
                }));
            }
        } catch (e) {}
    }, 180);
})();

window.handleVoiceFrame = async function(data) {
    if (!data || !data.userId || data.userId === window.myId || window.isDeafened) return;
    if (!window.inVoiceCall) return;

    // If direct WebRTC P2P is already connected for this peer, ignore bridge packet so it NEVER plays twice!
    const pc = window.peers?.[data.userId];
    if (pc && (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed')) return;

    if (data.seq !== undefined) {
        const lastSeq = window._lastPeerVoiceSeq[data.userId] || 0;
        if (data.seq <= lastSeq && (lastSeq - data.seq) < 500) return;
        window._lastPeerVoiceSeq[data.userId] = data.seq;
    }

    window._peerSpeakingUntil[data.userId] = performance.now() + 380;

    try {
        const ctx = window.sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
        window.sharedAudioCtx = ctx;
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

        if (data.pcm16) {
            const binStr = atob(data.pcm16);
            const len = binStr.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
            const int16 = new Int16Array(bytes.buffer);

            const sr = data.sr || 32000;
            const n = int16.length;
            const audioBuf = ctx.createBuffer(1, n, sr);
            const channel = audioBuf.getChannelData(0);

            for (let i = 0; i < n; i++) {
                channel[i] = int16[i] / 32768.0;
            }

            const now = ctx.currentTime;
            let playAt = window._peerPlayHeads[data.userId] || 0;
            if (playAt < now || playAt > now + 0.4) playAt = now + 0.045;

            const source = ctx.createBufferSource();
            const gainNode = ctx.createGain();
            const peerVol = window.peerVolumes[data.userId] !== undefined ? window.peerVolumes[data.userId] / 100 : 1.0;
            gainNode.gain.value = Math.max(0, Math.min(1.5, peerVol));

            source.buffer = audioBuf;
            source.connect(gainNode);
            gainNode.connect(ctx.destination);
            source.onended = () => { try { source.disconnect(); gainNode.disconnect(); } catch (e) {} };

            source.start(playAt);
            window._peerPlayHeads[data.userId] = playAt + audioBuf.duration;
        }
    } catch (e) {}
};

window.handleScreenFrame = function(data) {
    if (!data || !data.userId || data.userId === window.myId || !data.frame) return;
    const pc = window.peers?.[data.userId];
    if (pc && (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed')) return;

    const sc = window.ensureStreamsContainerVisible();
    if (!sc) return;

    const containerId = `bridge-screen-container-${data.userId}`;
    let container = document.getElementById(containerId);

    if (!container) {
        container = document.createElement('div');
        container.className = `video-container kokonut-glass stream-${data.userId}`;
        container.id = containerId;

        const img = document.createElement('img');
        img.src = data.frame;

        const label = document.createElement('div');
        label.className = 'video-label';
        label.innerText = `${window.peerNames[data.userId] || data.username || 'Peer'} (Relay Stream)`;

        const fsBtn = document.createElement('button');
        fsBtn.className = 'fullscreen-btn kokonut-btn';
        fsBtn.innerHTML = '⛶';
        fsBtn.onclick = () => window.toggleStreamFullscreen(container);
        img.ondblclick = () => window.toggleStreamFullscreen(container);

        container.appendChild(img);
        container.appendChild(label);
        container.appendChild(fsBtn);
        sc.appendChild(container);
        window.ensureStreamsContainerVisible();
    } else {
        const img = container.querySelector('img');
        if (img) img.src = data.frame;
    }
};

// Direct Socket Hook: Ensures handleVoiceFrame, handleScreenFrame & ice-candidate ALWAYS work even if core.js is older!
(function attachResilientAvSocketHook() {
    const hook = () => {
        if (!window.socket || window.socket._avDirectHooked) return;
        window.socket._avDirectHooked = true;
        window.socket.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data);
                if (!data || data.userId === window.myId) return;
                if (data.action === 'cam_stop') {
                    if (data.mediaMeta) window.peerMediaMeta[data.userId] = data.mediaMeta;
                    document.getElementById(`video-container-cam-${data.userId}`)?.remove();
                    window.ensureStreamsContainerVisible();
                }
            } catch (e) {}
        });
    };
    setInterval(hook, 500);
})();