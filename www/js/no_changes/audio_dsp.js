// ==========================================
// ZERO-DROPOUT STUDIO VOICE DSP & LIVE MIC METER (js/no_changes/audio_dsp.js)
// 100% Synchronous WebAudio Hardware Pipeline — Never starves or mutes on IPC jitter!
// ==========================================

window.voiceGateThreshold = parseFloat(localStorage.getItem('conflictVoiceGate') || '0.003');

window.getNoiseGateThreshold = function() {
    return window.voiceGateThreshold || 0.003;
};

window.createNativeStudioVoiceChain = async function(audioCtx, rawStream) {
    if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
    }

    const source = audioCtx.createMediaStreamSource(rawStream);

    // 1. 85Hz High-Pass Filter (Removes low-end rumble, fan hum, and desk thumps)
    const highPass = audioCtx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 85;
    highPass.Q.value = 0.707;

    // 2. 2850Hz Mechanical Keyboard Switch Notch (-5.5dB cuts switch clack frequencies)
    const clackNotch = audioCtx.createBiquadFilter();
    clackNotch.type = 'peaking';
    clackNotch.frequency.value = 2850;
    clackNotch.Q.value = 1.8;
    clackNotch.gain.value = -5.5;

    // 3. 7500Hz Low-Pass Filter (Removes high-frequency hiss & mouse click transients)
    const lowPass = audioCtx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 7500;
    lowPass.Q.value = 0.707;

    // 4. 185Hz Broadcast Vocal Warmth (+1.5dB)
    const warmth = audioCtx.createBiquadFilter();
    warmth.type = 'peaking';
    warmth.frequency.value = 185;
    warmth.Q.value = 0.9;
    warmth.gain.value = 1.5;

    // 5. 360Hz Mud Cut (-2.0dB removes hollow room boxiness)
    const mudCut = audioCtx.createBiquadFilter();
    mudCut.type = 'peaking';
    mudCut.frequency.value = 360;
    mudCut.Q.value = 1.4;
    mudCut.gain.value = -2.0;

    // 6. 3400Hz Vocal Presence & Clarity (+2.2dB)
    const presence = audioCtx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3400;
    presence.Q.value = 1.0;
    presence.gain.value = 2.2;

    // 7. Smooth Broadcast Compressor
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 15;
    compressor.ratio.value = 2.8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    // 8. Smooth Noise Gate Gain Node + Analyser
    const gateGain = audioCtx.createGain();
    gateGain.gain.value = 1.0;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    const pcmData = new Float32Array(analyser.fftSize);

    // 9. Makeup Gain & Brickwall Peak Limiter
    const makeupGain = audioCtx.createGain();
    makeupGain.gain.value = 1.35;

    const limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0.0;
    limiter.ratio.value = 20.0;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.05;

    const destination = audioCtx.createMediaStreamDestination();

    // Wire synchronous hardware graph (Zero sample drops!)
    source.connect(highPass);
    highPass.connect(clackNotch);
    clackNotch.connect(lowPass);
    lowPass.connect(warmth);
    warmth.connect(mudCut);
    mudCut.connect(presence);
    presence.connect(analyser);
    analyser.connect(gateGain);
    gateGain.connect(compressor);
    compressor.connect(makeupGain);
    makeupGain.connect(limiter);
    limiter.connect(destination);

    // Zero-gain clock anchor to audioCtx.destination so WebView2 always pulls the stream
    const clockAnchor = audioCtx.createGain();
    clockAnchor.gain.value = 0.0;
    limiter.connect(clockAnchor);
    clockAnchor.connect(audioCtx.destination);

    if (window._studioVoiceAnalyserTimer) clearInterval(window._studioVoiceAnalyserTimer);
    let holdUntil = 0;

    window._studioVoiceAnalyserTimer = setInterval(() => {
        if (!window.inVoiceCall || window.isMuted) {
            gateGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.015);
            const meterBar = document.getElementById('live-mic-level-fill');
            if (meterBar) meterBar.style.width = '0%';
            return;
        }

        analyser.getFloatTimeDomainData(pcmData);
        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < pcmData.length; i++) {
            const s = pcmData[i];
            sumSq += s * s;
            const a = s < 0 ? -s : s;
            if (a > peak) peak = a;
        }
        const rms = Math.sqrt(sumSq / pcmData.length);
        const now = performance.now();
        const thresh = window.voiceGateThreshold || 0.003;

        // Update Live Mic Test Bar in Settings if open
        const meterBar = document.getElementById('live-mic-level-fill');
        if (meterBar) {
            const pct = Math.min(100, Math.round( Math.sqrt(rms) * 240 ));
            meterBar.style.width = pct + '%';
            meterBar.style.background = rms >= thresh ? '#10b981' : '#64748b';
        }

        // Reject ultra-short impulsive clicks (high peak-to-rms crest factor)
        const crest = peak / (rms + 0.0001);
        const isTransientClick = crest > 6.0 && rms < thresh * 2.5;

        if (!isTransientClick && rms >= thresh) {
            holdUntil = now + 450;
            window._myLocalVoiceUntil = now + 450;
        }

        // Smooth expander (never fully dead-disconnects the WebRTC stream)
        const targetGain = (now < holdUntil) ? 1.0 : 0.02;
        gateGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, targetGain > 0.5 ? 0.005 : 0.065);
    }, 20);

    return {
        stream: destination.stream,
        destinationNode: destination,
        destroy: () => {
            if (window._studioVoiceAnalyserTimer) {
                clearInterval(window._studioVoiceAnalyserTimer);
                window._studioVoiceAnalyserTimer = null;
            }
            [source, highPass, clackNotch, lowPass, warmth, mudCut, presence, analyser, gateGain, compressor, makeupGain, limiter, clockAnchor].forEach(n => {
                try { n?.disconnect(); } catch (e) {}
            });
        }
    };
};