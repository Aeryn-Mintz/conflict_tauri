// ==========================================
// CENTRAL NETWORK, THEME, VTT FX & STATE ROUTER (js/core.js — Complete v2.0.1 Edition)
// Dual Rust TCP (1883) + WebSocket MQTT Mesh + 10.66.0.x LAN Blaster + Vault + Volumetric Fog & Per-Asset Light
// ==========================================

window.myId = localStorage.getItem('conflictPersistentUid') || Math.random().toString(36).substring(2, 15);
localStorage.setItem('conflictPersistentUid', window.myId);

window.peerNames = {};
window.peerAvatars = {};
window.peerIps = {};
window.peerInCall = {};
window.inVoiceCall = false;
window.myVirtualIp = '10.66.0.x';
window.defaultAvatar = './Banaya.png';
window.partySheets = {};
window.viewingParty = false;
window.isDM = false;
window.viewingRemoteUid = null;
window._myNetAvatar = null;

window.isCustomAvatar = function(str) {
    return typeof str === 'string' && str.startsWith('data:image/');
};

window.prepareMyNetAvatar = function(rawUrl, callback) {
    const src = rawUrl || localStorage.getItem('appAvatar');
    if (!window.isCustomAvatar(src)) {
        window._myNetAvatar = window.defaultAvatar || './Banaya.png';
        if (callback) callback(window._myNetAvatar);
        return;
    }
    const img = new Image();
    img.onload = () => {
        try {
            const c = document.createElement('canvas');
            c.width = 96;
            c.height = 96;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, 96, 96);
            ctx.save();
            ctx.beginPath();
            ctx.arc(48, 48, 48, 0, Math.PI * 2);
            ctx.clip();

            const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
            const sx = ((img.naturalWidth || img.width) - minSide) / 2;
            const sy = ((img.naturalHeight || img.height) - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 96, 96);
            ctx.restore();

            let webp = c.toDataURL('image/webp', 0.72);
            if (webp.length > 1800) {
                webp = c.toDataURL('image/webp', 0.55);
            }
            window._myNetAvatar = webp;
            if (rawUrl) localStorage.setItem('appAvatar', rawUrl);
            if (callback) callback(webp);
        } catch (e) {
            window._myNetAvatar = src;
            if (callback) callback(src);
        }
    };
    img.onerror = () => {
        window._myNetAvatar = src;
        if (callback) callback(src);
    };
    img.src = src;
};

window.getMySyncAvatar = function() {
    return window._myNetAvatar || localStorage.getItem('appAvatar') || window.defaultAvatar || './Banaya.png';
};

setTimeout(() => {
    window.prepareMyNetAvatar(null, (readyAvatar) => {
        if (window.isCustomAvatar(readyAvatar) && window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.broadcastAvatarUpdate(readyAvatar);
        }
    });
}, 250);

window.broadcastAvatarUpdate = function(newAvatarUrl) {
    window.prepareMyNetAvatar(newAvatarUrl, (avatarToSend) => {
        const username = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'User';
        if (window.renderConnectedUsers) window.renderConnectedUsers();

        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({
                action: 'avatar_update',
                userId: window.myId,
                username: username,
                avatar: avatarToSend,
                avatarImg: avatarToSend,
                ts: Date.now()
            }));
            window.socket.send(JSON.stringify({
                action: 'presence',
                targetId: null,
                userId: window.myId,
                username: username,
                avatar: avatarToSend,
                avatarImg: avatarToSend,
                virtualIp: window.myVirtualIp,
                inCall: window.inVoiceCall,
                ts: Date.now()
            }));
        }
    });
};

// ==========================================
// 1. HYBRID RUST TCP (1883) + WEBSOCKET MQTT MESH SOCKET (ANTI-ECHO / ANTI-CRASH)
// ==========================================
class ConflictBrowserMqttSocket {
    constructor() {
        this.readyState = 0; // CONNECTING
        this.OPEN = 1;
        this.onopen = null;
        this.onmessage = null;
        this.onerror = null;
        this.listeners = { message: [], open: [], error: [] };
        this.clients = [];
        this.recentPacketKeys = new Set();
        this.pendingQueue = [];
        this._chunkBuffers = {};
        this._completedAssets = new Set();
        this._rustMqttWired = false;

        const activeNet = JSON.parse(localStorage.getItem('conflictActiveNetwork') || '{"code":"DEFAULT","name":"Network"}');
        const meta = this.sanitizeRoomMeta(activeNet.name, activeNet.code);
        this.roomCode = meta.cleanCode;
        this.roomName = meta.cleanName;
        this.roomTopics = meta.topics;
        this.mediaTopic = meta.mediaTopic;
        this.RADAR_QUERY_TOPIC = 'conflict-global-radar-v1/query';
        this.RADAR_RESPONSE_TOPIC = 'conflict-global-radar-v1/response';

        this.connectBrokers();
    }

    sanitizeRoomMeta(roomName, roomCode) {
        let rawName = String(roomName || '').trim();
        let cleanCode = String(roomCode || 'DEFAULT').trim().toUpperCase();
        if (rawName.includes('|')) {
            const parts = rawName.split('|');
            rawName = parts[0].trim();
            if ((!cleanCode || cleanCode === 'DEFAULT') && parts[1]) cleanCode = parts[1].trim().toUpperCase();
        }
        if (cleanCode.includes('|')) cleanCode = cleanCode.split('|').pop().trim().toUpperCase();
        cleanCode = cleanCode.replace(/[^A-Z0-9-]/g, '') || 'DEFAULT';

        const cleanName = rawName || `Network #${cleanCode}`;
        const codeTopic = `conflict-room-${cleanCode}`;
        const mediaTopic = `conflict-media-${cleanCode}`;

        const topics = [codeTopic];
        return { cleanName, cleanCode, mediaTopic, topics };
    }

    learnPeerTopic(_peerRoomName) {}

getPacketSignature(msgStr) {
        if (!msgStr) return null;
        try {
            const act = msgStr.match(/"action"\s*:\s*"([^"]+)"/)?.[1];
            if (!act) return null;
            // NEVER collapse distinct ICE candidates or SDP offers that share the same millisecond timestamp!
            if (act === 'ice-candidate' || act === 'ice-candidates' || act === 'offer' || act === 'answer') {
                const sigId = msgStr.match(/"sigId"\s*:\s*"([^"]+)"/)?.[1];
                return sigId ? `${act}:${sigId}` : msgStr;
            }
            const uid = msgStr.match(/"userId"\s*:\s*"([^"]+)"/)?.[1] || '';
            const seq = msgStr.match(/"seq"\s*:\s*(\d+)/)?.[1] || msgStr.match(/"ts"\s*:\s*(\d+)/)?.[1] || '';
            if (seq) return `${act}:${uid}:${seq}`;
        } catch (e) {}
        return msgStr.length < 512 ? msgStr : `${msgStr.slice(0, 120)}:${msgStr.length}`;
    }

    isDuplicate(msgStr) {
        const sig = this.getPacketSignature(msgStr);
        if (sig && this.recentPacketKeys.has(sig)) return true;
        return false;
    }

    remember(msgStr) {
        const sig = this.getPacketSignature(msgStr);
        if (sig) {
            this.recentPacketKeys.add(sig);
            setTimeout(() => this.recentPacketKeys.delete(sig), 6000);
        }
    }

    addEventListener(type, fn) {
        if (!this.listeners[type]) this.listeners[type] = [];
        this.listeners[type].push(fn);
    }

    removeEventListener(type, fn) {
        if (!this.listeners[type]) return;
        this.listeners[type] = this.listeners[type].filter(f => f !== fn);
    }

    dispatchIncoming(msgStr) {
        try {
            if (msgStr.startsWith('{"_cflLanAsset":')) {
                const ptr = JSON.parse(msgStr);
                if (ptr.userId === window.myId) return;
                if (window.__TAURI__?.core?.invoke && ptr.peerIp && ptr.peerIp.startsWith('10.66.0.')) {
                    window.__TAURI__.core.invoke('fetch_lan_asset', {
                        peerIp: ptr.peerIp,
                        assetId: ptr.id
                    }).then((fullPayload) => {
                        if (fullPayload) {
                            if (!this._completedAssets) this._completedAssets = new Set();
                            this._completedAssets.add(ptr.id);
                            this.dispatchIncoming(fullPayload);
                        }
                    }).catch(() => {});
                }
                return;
            }
            if (msgStr.startsWith('{"_cflChunk":')) {
                const c = JSON.parse(msgStr);
                if (this._completedAssets && this._completedAssets.has(c.id)) return;
                if (!this._chunkBuffers) this._chunkBuffers = {};
                if (!this._chunkBuffers[c.id]) {
                    this._chunkBuffers[c.id] = { parts: new Array(c.total), count: 0, ts: Date.now() };
                }
                const buf = this._chunkBuffers[c.id];
                if (buf.parts[c.idx] === undefined) {
                    buf.parts[c.idx] = c.data;
                    buf.count++;
                }
                if (buf.count === c.total) {
                    const fullMsg = buf.parts.join('');
                    delete this._chunkBuffers[c.id];
                    this.dispatchIncoming(fullMsg);
                }
                return;
            }
        } catch (e) {}

        const ev = { data: msgStr };
        if (typeof this.onmessage === 'function') {
            try { this.onmessage(ev); } catch (e) {}
        }
        (this.listeners.message || []).forEach(fn => {
            try { fn(ev); } catch (e) {}
        });
    }

    connectBrokers() {
        if (window.__TAURI__?.core?.invoke && window.__TAURI__?.event?.listen && !this._rustMqttWired) {
            this._rustMqttWired = true;
            const { invoke } = window.__TAURI__.core;
            const { listen } = window.__TAURI__.event;

            const initialSubs = [...this.roomTopics, this.mediaTopic, this.RADAR_QUERY_TOPIC];
            invoke('start_rust_mqtt', { roomCode: this.roomCode, topics: initialSubs }).catch(() => {});

            listen('rust-mqtt-connected', () => {
                if (this.readyState !== 1) {
                    this.readyState = 1;
                    if (typeof this.onopen === 'function') this.onopen({});
                    (this.listeners.open || []).forEach(fn => fn({}));
                }
                while (this.pendingQueue.length > 0) {
                    const m = this.pendingQueue.shift();
                    this.send(m);
                }
            });

            listen('rust-mqtt-msg', (ev) => {
                const { topic, payload: msgStr } = ev.payload || {};
                if (!msgStr) return;

                if (topic === this.RADAR_QUERY_TOPIC) {
                    try {
                        const query = JSON.parse(msgStr);
                        const codeHash = window.hashRoomCode ? window.hashRoomCode(this.roomCode) : null;
                        const hostName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'PC Host';
                        const resp = JSON.stringify({
                            requesterId: query.requesterId,
                            roomCode: '🔒 LOCKED',
                            codeHash: codeHash,
                            hostName: hostName,
                            roomName: this.roomName,
                            avatar: './Banaya.png',
                            requiresCode: true
                        });
                        invoke('rust_mqtt_publish', { topics: [this.RADAR_RESPONSE_TOPIC], payload: resp }).catch(() => {});
                    } catch (e) {}
                    return;
                }

                if (this.roomTopics.includes(topic) || topic === this.mediaTopic) {
                    if (this.isDuplicate(msgStr)) return;
                    this.remember(msgStr);
                    const senderId = msgStr.match(/"userId"\s*:\s*"([^"]+)"/)?.[1];
                    if (senderId && senderId === window.myId) return;
                    this.dispatchIncoming(msgStr);
                }
            });
        }

        if (typeof mqtt === 'undefined') return;
        const brokers = [
            'wss://broker.emqx.io:8084/mqtt'
        ];

        brokers.forEach((url) => {
            try {
                const client = mqtt.connect(url, {
                    clientId: `cfl_pc_${this.roomCode}_${Math.random().toString(16).slice(2, 10)}`,
                    protocolVersion: 4,
                    keepalive: 30,
                    connectTimeout: 7000,
                    reconnectPeriod: 4000,
                    clean: true
                });

                client.on('error', () => {});
                client.on('connect', () => {
                    const subs = [...this.roomTopics, this.mediaTopic, this.RADAR_QUERY_TOPIC];
                    client.subscribe(subs, { qos: 0 }, () => {
                        if (this.readyState !== 1) {
                            this.readyState = 1;
                            if (typeof this.onopen === 'function') this.onopen({});
                            (this.listeners.open || []).forEach(fn => fn({}));
                        }
                        while (this.pendingQueue.length > 0) {
                            const m = this.pendingQueue.shift();
                            this.send(m);
                        }
                    });
                });

                client.on('message', (topic, payload) => {
                    const msgStr = payload.toString();

                    if (topic === this.RADAR_QUERY_TOPIC) {
                        try {
                            const query = JSON.parse(msgStr);
                            const codeHash = window.hashRoomCode ? window.hashRoomCode(this.roomCode) : null;
                            const hostName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'PC Host';
                            client.publish(this.RADAR_RESPONSE_TOPIC, JSON.stringify({
                                requesterId: query.requesterId,
                                roomCode: '🔒 LOCKED',
                                codeHash: codeHash,
                                hostName: hostName,
                                roomName: this.roomName,
                                avatar: './Banaya.png',
                                requiresCode: true
                            }), { qos: 0 });
                        } catch (e) {}
                        return;
                    }

                    if (this.roomTopics.includes(topic) || topic === this.mediaTopic) {
                        if (this.isDuplicate(msgStr)) return;
                        this.remember(msgStr);
                        const senderId = msgStr.match(/"userId"\s*:\s*"([^"]+)"/)?.[1];
                        if (senderId && senderId === window.myId) return;
                        this.dispatchIncoming(msgStr);
                    }
                });

                this.clients.push(client);
            } catch (e) {}
        });
    }

    send(msgStr) {
        if (this.readyState !== 1) {
            if (this.pendingQueue.length < 40) this.pendingQueue.push(msgStr);
            return;
        }

        if (msgStr && msgStr.includes('"action":"dice_roll"') && !msgStr.includes('"physicsSeed"')) {
            try {
                const parsed = JSON.parse(msgStr);
                if (parsed.action === 'dice_roll') {
                    parsed.physicsSeed = Math.floor(Math.random() * 1000000);
                    parsed.throwVector = {
                        vx: +(Math.random() * 16 - 8).toFixed(2),
                        vy: +(Math.random() * -14 - 6).toFixed(2),
                        spin: +(Math.random() * 720 - 360).toFixed(1)
                    };
                    msgStr = JSON.stringify(parsed);
                }
            } catch (e) {}
        }

        this.remember(msgStr);

        const CHUNK_SIZE = 40000;
        const isLiveStreamPacket = msgStr.includes('"screen_frame"') || msgStr.includes('"voice_frame"');
        if (msgStr && msgStr.length > 45000 && !isLiveStreamPacket && !msgStr.startsWith('{"_cflChunk":')) {
            const chunkId = `${window.myId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            if (window.__TAURI__?.core?.invoke && window.myVirtualIp && window.myVirtualIp.startsWith('10.66.0.')) {
                window.__TAURI__.core.invoke('host_lan_asset', { assetId: chunkId, payload: msgStr }).then(() => {
                    const lanPtr = JSON.stringify({
                        _cflLanAsset: 1,
                        userId: window.myId,
                        peerIp: window.myVirtualIp,
                        id: chunkId
                    });
                    this.clients.forEach(c => {
                        if (c && c.connected) {
                            this.roomTopics.forEach(t => { try { c.publish(t, lanPtr, { qos: 0 }); } catch (e) {} });
                        }
                    });
                    window.__TAURI__.core.invoke('rust_mqtt_publish', { topics: this.roomTopics, payload: lanPtr }).catch(() => {});
                }).catch(() => {});
            }

            const total = Math.ceil(msgStr.length / CHUNK_SIZE);
            for (let i = 0; i < total; i++) {
                const slice = msgStr.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
                const packet = JSON.stringify({
                    _cflChunk: 1,
                    userId: window.myId,
                    id: chunkId,
                    idx: i,
                    total: total,
                    data: slice
                });
                setTimeout(() => {
                    this.clients.forEach(c => {
                        if (c && c.connected) {
                            this.roomTopics.forEach(t => {
                                try { c.publish(t, packet, { qos: 0 }); } catch (e) {}
                            });
                        }
                    });
                    if (window.__TAURI__?.core?.invoke) {
                        window.__TAURI__.core.invoke('rust_mqtt_publish', { topics: this.roomTopics, payload: packet }).catch(() => {});
                    }
                }, i * 25);
            }
            return;
        }

        this.clients.forEach(c => {
            if (c && c.connected) {
                this.roomTopics.forEach(t => {
                    try { c.publish(t, msgStr, { qos: 0 }); } catch (e) {}
                });
            }
        });

        if (window.__TAURI__?.core?.invoke) {
            window.__TAURI__.core.invoke('rust_mqtt_publish', {
                topics: this.roomTopics,
                payload: msgStr
            }).catch(() => {});
        }
    }
}

window.socket = new ConflictBrowserMqttSocket();
window.hasAnnouncedJoin = false;
window.presenceHeartbeat = null;
window._lastJoinSentAt = 0;

window.sendJoinPacket = function(force = false) {
    if (!window.socket || window.socket.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (!force && now - window._lastJoinSentAt < 1200) return;
    window._lastJoinSentAt = now;

    const username = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'User';
    const activeNet = JSON.parse(localStorage.getItem('conflictActiveNetwork') || '{}');

    window.socket.send(JSON.stringify({
        action: 'join',
        userId: window.myId,
        username: username,
        avatar: window.getMySyncAvatar(),
        avatarImg: window.getMySyncAvatar(),
        virtualIp: window.myVirtualIp,
        inCall: window.inVoiceCall,
        roomCode: activeNet.code || 'DEFAULT',
        roomName: activeNet.name || `Network #${activeNet.code || 'DEFAULT'}`,
        ts: now
    }));
};

window.announceRoomJoin = async function() {
    if (!window.socket || window.socket.readyState !== WebSocket.OPEN) return;

    let activeNet = JSON.parse(localStorage.getItem('conflictActiveNetwork') || '{"code":"DEFAULT","name":"Network"}');
    if (activeNet.name && activeNet.name.includes('|')) {
        const parts = activeNet.name.split('|');
        activeNet.name = parts[0].trim();
        if (parts[1] && (!activeNet.code || activeNet.code === 'DEFAULT')) {
            activeNet.code = parts[1].trim().toUpperCase();
        }
        localStorage.setItem('conflictActiveNetwork', JSON.stringify(activeNet));
    }

    if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
        try {
            const res = await window.__TAURI__.core.invoke('start_virtual_lan', { roomCode: activeNet.code || 'DEFAULT' });
            if (res && res.virtualIp) {
                window.myVirtualIp = res.virtualIp;
            }
        } catch (e) {
            console.warn('[Tauri LAN Invoke Warning]:', e);
        }
    }

    window.sendJoinPacket(true);

    if (!window.hasAnnouncedJoin) {
        window.hasAnnouncedJoin = true;
        setTimeout(() => window.sendJoinPacket(true), 2000);
        if (window.addChatLine) {
            window.addChatLine('System', `🌐 Connected to Network **${activeNet.name || activeNet.code || 'Party'}** (Virtual LAN IP: **${window.myVirtualIp}** 🎮).`, 'system');
        }
        if (window.renderConnectedUsers) window.renderConnectedUsers();

        if (window.presenceHeartbeat) clearInterval(window.presenceHeartbeat);
        window.presenceHeartbeat = setInterval(() => {
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                const currentName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'User';
                window.socket.send(JSON.stringify({
                    action: 'presence',
                    targetId: null,
                    userId: window.myId,
                    username: currentName,
                    avatar: window.getMySyncAvatar(),
                    avatarImg: window.getMySyncAvatar(),
                    virtualIp: window.myVirtualIp,
                    inCall: window.inVoiceCall,
                    ts: Date.now()
                }));
            }
        }, 8000);
    }
};

window.socket.onopen = () => {
    window.announceRoomJoin();
};

window.socket.onmessage = async (event) => {
    let data;
    try { data = JSON.parse(event.data); } catch (e) { return; }
    if (!data || !data.action) return;

    if (data.userId && data.userId !== window.myId) {
        let peerListChanged = false;

        if (!window.peerNames[data.userId]) {
            window.peerNames[data.userId] = data.username || 'Member';
            peerListChanged = true;
        } else if (data.username && data.username !== 'Guest' && data.username !== 'User' && window.peerNames[data.userId] !== data.username) {
            window.peerNames[data.userId] = data.username;
            peerListChanged = true;
        }

        const incAvatar = data.avatarImg || data.avatar;
        if (window.isCustomAvatar(incAvatar) && window.peerAvatars[data.userId] !== incAvatar) {
            window.peerAvatars[data.userId] = incAvatar;
            peerListChanged = true;
        } else if (!window.peerAvatars[data.userId]) {
            window.peerAvatars[data.userId] = incAvatar || window.defaultAvatar;
            peerListChanged = true;
        }

        if (data.virtualIp && window.peerIps[data.userId] !== data.virtualIp) {
            window.peerIps[data.userId] = data.virtualIp;
            peerListChanged = true;
        }

        if (typeof data.inCall === 'boolean' && window.peerInCall[data.userId] !== data.inCall) {
            window.peerInCall[data.userId] = data.inCall;
            peerListChanged = true;
        } else if (window.peerInCall[data.userId] === undefined) {
            window.peerInCall[data.userId] = false;
        }

        if (peerListChanged && window.renderConnectedUsers) {
            window.renderConnectedUsers();
        }
    }

    if (data.action === 'voice_frame') {
        if (window.handleVoiceFrame) window.handleVoiceFrame(data);
        return;
    }

    if ((data.action === 'screen_frame' || data.action === 'screen_stop') && data.userId !== window.myId) {
        if (window.handleScreenFrame) window.handleScreenFrame(data);
        if (data.action === 'screen_stop') {
            document.querySelectorAll(`.stream-${data.userId}`).forEach(el => {
                if (el.id && (el.id.startsWith('video-container-') || el.id.startsWith('bridge-screen-container-'))) el.remove();
            });
        }
        return;
    }

    if (data.action === 'room_ready') {
        window.sendJoinPacket(false);
        return;
    }

    if (data.action === 'avatar_update' && data.userId !== window.myId) {
        if (window.renderConnectedUsers) window.renderConnectedUsers();
        return;
    }

    if (data.action === 'call_state' && data.userId !== window.myId) {
        const nowInCall = !!data.inCall;
        window.peerInCall[data.userId] = nowInCall;
        if (data.mediaMeta && window.peerMediaMeta) {
            window.peerMediaMeta[data.userId] = data.mediaMeta;
        }

        if (!nowInCall && !(data.mediaMeta?.screenVideoTrackId || data.mediaMeta?.camVideoTrackId)) {
            if (window.peers && window.peers[data.userId]) {
                try { window.peers[data.userId].close(); } catch (e) {}
                delete window.peers[data.userId];
            }
            if (window.iceCandidateQueue) delete window.iceCandidateQueue[data.userId];
            document.querySelectorAll(`.stream-${data.userId}`).forEach(el => el.remove());
        } else if (window.handleWebRTCSignal) {
            // Delegate cleanly to handleWebRTCSignal so Perfect Negotiation avoids Offer collisions!
            window.handleWebRTCSignal(data);
        }

        if (window.playUiSound) window.playUiSound(nowInCall ? 'join_call' : 'leave_call');
        if (window.addChatLine) {
            const pName = window.peerNames[data.userId] || data.username || 'A friend';
            window.addChatLine('System', nowInCall ? `🎙️ **${pName}** joined the Voice Channel.` : `📴 **${pName}** left the Voice Channel.`, 'system');
        }
        if (window.renderConnectedUsers) window.renderConnectedUsers();
        if (window.updateVoiceStatusText) window.updateVoiceStatusText();
        return;
    }
    
    if (data.action === 'join' && data.userId !== window.myId) {
        if (window.playUiSound) window.playUiSound('peer_join');
        if (window.renderConnectedUsers) window.renderConnectedUsers();
        
        window.socket.send(JSON.stringify({
            action: 'presence',
            targetId: data.userId,
            userId: window.myId,
            username: document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'Guest',
            avatar: window.getMySyncAvatar(),
            avatarImg: window.getMySyncAvatar(),
            virtualIp: window.myVirtualIp,
            inCall: window.inVoiceCall,
            ts: Date.now()
        }));

        if (window.ytQueue && window.ytQueue.length > 0 && window.sendFullYtSync) {
            window.sendFullYtSync(data.userId);
        }
        
        if (window.isDM) {
            window.socket.send(JSON.stringify({ action: 'set_campaign_system', system: document.getElementById('rpg-system-select')?.value || 'dnd' }));
            if (window.initiativeList && window.initiativeList.length > 0) window.socket.send(JSON.stringify({ action: 'sync_initiative', list: window.initiativeList, turn: window.initiativeTurn }));
            if (window.vttWeatherState) {
                window.socket.send(JSON.stringify({ action: 'vtt_fx_sync', weather: window.vttWeatherState, fog: !!window.vttFogEnabled, radius: window.vttTorchRadius || 220, ts: Date.now() }));
            }
        }
    }
    else if (data.action === 'presence' && (!data.targetId || data.targetId === window.myId)) {
        if (data.userId === window.myId) return;
        if (window.renderConnectedUsers) window.renderConnectedUsers();
    }

    if (['offer', 'answer', 'ice-candidate', 'ice-candidates', 'join', 'presence'].includes(data.action)) {
        if (window.handleWebRTCSignal) window.handleWebRTCSignal(data);
    }

    if (data.action === 'set_campaign_system' && window.applyCampaignSystem) { window.applyCampaignSystem(data.system, false); if(window.addChatLine) window.addChatLine('System', `👑 The DM set the campaign system to **${data.system.toUpperCase()}**.`, 'system'); }
    else if (data.action === 'request_sheets' && window.saveCharacterSheet) window.saveCharacterSheet(document.getElementById('rpg-system-select')?.value || 'dnd');
    else if (data.action === 'sheet_update') { 
        window.partySheets[data.userId] = { username: data.username, system: data.system, charName: data.charName, data: data.data, portrait: data.portrait }; 
        if (window.isDM && window.viewingParty) { if (document.getElementById('party-list-grid') && window.renderPartyList) window.renderPartyList(); if (window.viewingRemoteUid === data.userId && window.renderRemoteSheet) window.renderRemoteSheet(data.userId); } 
    }
    else if (data.action === 'set_map_bg') { if (window.setMapBackground) window.setMapBackground(data.image, data.w, data.h); }
    else if (data.action === 'vtt_fx_sync' && window.applyIncomingVttFx) { window.applyIncomingVttFx(data); }
    else if (data.action === 'claim_dm') { if(window.addChatLine) window.addChatLine('System', `👑 ${data.username} is now the Dungeon Master.`, 'system'); const dmBtn = document.getElementById('claim-dm-btn'); if (data.userId !== window.myId && dmBtn) { dmBtn.innerText = `👑 DM: ${data.username}`; dmBtn.disabled = true; dmBtn.style.borderColor = "var(--border-color)"; dmBtn.style.color = "var(--text-muted)"; } }
    else if (data.action === 'release_dm') { if(window.addChatLine) window.addChatLine('System', `👑 The Dungeon Master role is now open.`, 'system'); const dmBtn = document.getElementById('claim-dm-btn'); if(dmBtn) { dmBtn.innerText = `👑 Claim DM`; dmBtn.disabled = false; dmBtn.style.borderColor = "#fbbf24"; dmBtn.style.color = "#fbbf24"; } }
    else if (data.action === 'chat_message') {
        const incAv = data.avatarImg || data.avatar;
        if (data.userId !== window.myId && window.playUiSound) window.playUiSound('chat_in');
        if (window.addChatLine) window.addChatLine(data.username || 'Guest', data.text || '', data.type || 'normal', window.peerAvatars[data.userId] || incAv);
    }
    else if (data.action === 'dice_chat_message') {
        const incAv = data.avatarImg || data.avatar;
        if (data.userId !== window.myId && window.playUiSound) window.playUiSound('chat_in');
        if (window.addChatLine) window.addChatLine(data.username || 'Guest', data.text || '', 'dice', window.peerAvatars[data.userId] || incAv);
    }
    else if (data.action === 'dice_roll' && data.userId !== window.myId && window.animateDiceRoll2D) { 
        let mainSide = 20; if (Array.isArray(data.type)) { mainSide = parseInt(data.type[0].replace(/\D/g, '')) || 20; } else if (typeof data.type === 'string') { mainSide = parseInt(data.type.replace(/\D/g, '')) || 20; } 
        window._lastRemoteDiceThrowVector = data.throwVector || null;
        window.animateDiceRoll2D(data.results, data.type, data.customClasses); if (data.results.includes(mainSide) && window.triggerFireworks) window.triggerFireworks(); 
    }
    else if (data.action === 'add_initiative') { if(window.addInitiativeEntry) window.addInitiativeEntry(data.name, data.roll, data.avatar); }
    else if (data.action === 'sync_initiative') { window.initiativeList = data.list; window.initiativeTurn = data.turn; if(window.renderInitiativeList) window.renderInitiativeList(); }
    else if (data.action === 'token_add' && data.userId !== window.myId && window.placeTokenOnMap) window.placeTokenOnMap(data.token, false);
    else if (data.action === 'token_move' && data.userId !== window.myId) { const el = document.getElementById('map-token-' + data.tokenId); if (el) { el.style.left = data.x + 'px'; el.style.top = data.y + 'px'; if(window.mapAssets && window.mapAssets[data.tokenId]) { window.mapAssets[data.tokenId].x = data.x; window.mapAssets[data.tokenId].y = data.y; } } }
    else if (data.action === 'token_resize' && data.userId !== window.myId) { const el = document.getElementById('map-token-' + data.tokenId); if (el) { el.style.width = data.w + 'px'; el.style.height = data.h + 'px'; if(window.mapAssets && window.mapAssets[data.tokenId]) { window.mapAssets[data.tokenId].w = data.w; window.mapAssets[data.tokenId].h = data.h; } } }
    else if (data.action === 'token_zindex' && data.userId !== window.myId) { const el = document.getElementById('map-token-' + data.tokenId); if (el) { el.style.zIndex = data.z; if(window.mapAssets && window.mapAssets[data.tokenId]) { window.mapAssets[data.tokenId].z = data.z; } } }
    else if (data.action === 'token_hide' && data.userId !== window.myId) { const el = document.getElementById('map-token-' + data.tokenId); if (el && window.mapAssets && window.mapAssets[data.tokenId]) { window.mapAssets[data.tokenId].hidden = data.hidden; if (window.applyVisibility) window.applyVisibility(el, data.hidden); } }
    else if (data.action === 'token_light' && data.userId !== window.myId) {
        if (window.mapAssets && window.mapAssets[data.tokenId]) {
            window.mapAssets[data.tokenId].hasLight = !!data.hasLight;
            if (data.lightMult) window.mapAssets[data.tokenId].lightMult = data.lightMult;
        }
    }
    else if (data.action === 'tokens_clear' && data.userId !== window.myId) { document.getElementById('token-layer').innerHTML = ''; if (window.mapAssets) window.mapAssets = {}; }
    else if (data.action === 'token_remove' && data.userId !== window.myId) { const el = document.getElementById('map-token-' + data.tokenId); if (el) el.remove(); if(window.mapAssets) delete window.mapAssets[data.tokenId]; }
    else if (data.action === 'canvas_draw' && data.userId !== window.myId && window.remoteDraw) window.remoteDraw(data);
    else if (data.action === 'canvas_clear' && data.userId !== window.myId && window.ctx) window.ctx.clearRect(0, 0, window.mapWidth || 2400, window.mapHeight || 1600);
    else if (data.action === 'yt_request_sync' && data.userId !== window.myId) {
        if (window.ytQueue && window.ytQueue.length > 0 && window.sendFullYtSync) window.sendFullYtSync(data.userId);
    }
    else if (data.action === 'yt_state' && data.userId !== window.myId) {
        if (window.handleIncomingYtState) window.handleIncomingYtState(data);
    }
    else if (data.action === 'yt_load') {
        window.ytQueue.unshift({ id: data.videoId, title: data.title || `Video (${data.videoId})` });
        if (window.loadAndPlayVideo) window.loadAndPlayVideo(data.videoId, 0, 0, true);
    }
    else if (data.action === 'yt_queue_add') {
        window.ytQueue.push({ id: data.videoId, title: data.title || `Video (${data.videoId})` });
        if (window.currentQueueIndex === -1) {
            window.currentQueueIndex = 0;
            if (window.loadAndPlayVideo) window.loadAndPlayVideo(data.videoId, 0, 0, true);
        } else if (window.renderQueueUI) window.renderQueueUI();
    }
    else if (data.action === 'yt_skip' || data.action === 'yt_jump') {
        const nextIdx = data.action === 'yt_jump' ? data.index : (window.currentQueueIndex + 1);
        if (nextIdx !== window.currentQueueIndex && window.ytQueue[nextIdx]) {
            window.currentQueueIndex = nextIdx;
            if (window.loadAndPlayVideo) window.loadAndPlayVideo(window.ytQueue[nextIdx].id, nextIdx, 0, true);
        }
    }
    else if (data.action === 'yt_pause') {
        if (window.handleIncomingYtState) window.handleIncomingYtState({ ...data, state: 'pause' });
    }
    else if (data.action === 'yt_play') {
        if (window.handleIncomingYtState) window.handleIncomingYtState({ ...data, state: 'play' });
    }
    else if (data.action === 'yt_remove') {
        if (window.removeFromQueue) window.removeFromQueue(data.index, false);
    }
    else if (data.action === 'yt_sync' && (data.targetId === window.myId || !data.targetId)) {
        if (window.applyIncomingYtSync) window.applyIncomingYtSync(data);
    }
};

// ==========================================
// 2. GRID-SNAP & PERSISTENT PANEL LAYOUT ENGINE (Supports Resizable & Draggable #config-view!)
// ==========================================
window.PANEL_GRID_SIZE = 20;
window.PANEL_STORAGE_KEY = 'conflictPanelLayouts_v1';

window.snapToGrid = function(val, grid = window.PANEL_GRID_SIZE) {
    return Math.round(val / grid) * grid;
};

window.savePanelLayout = function(el) {
    if (!el || !el.id || window.innerWidth <= 850) return;
    if (el.offsetParent === null && el.style.position !== 'fixed') return;

    const saved = JSON.parse(localStorage.getItem(window.PANEL_STORAGE_KEY) || '{}');
    saved[el.id] = {
        left: parseInt(el.style.left, 10) || el.offsetLeft,
        top: parseInt(el.style.top, 10) || el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
        zIndex: parseInt(el.style.zIndex, 10) || 100
    };
    localStorage.setItem(window.PANEL_STORAGE_KEY, JSON.stringify(saved));
};

window.restorePanelLayout = function(el) {
    if (!el || !el.id || window.innerWidth <= 850) return;
    const saved = JSON.parse(localStorage.getItem(window.PANEL_STORAGE_KEY) || '{}');
    const cfg = saved[el.id];
    if (!cfg) return;

    el.style.right = 'auto';
    el.style.bottom = 'auto';

    const parent = (el.id === 'config-view') ? document.body : (el.offsetParent || document.querySelector('.main-content') || document.body);
    const maxW = Math.max(400, parent.clientWidth || window.innerWidth);
    const maxH = Math.max(300, parent.clientHeight || window.innerHeight);

    const safeLeft = Math.max(0, Math.min(cfg.left ?? 60, maxW - 220));
    const safeTop  = Math.max(0, Math.min(cfg.top ?? 40, maxH - 80));

    el.style.left = window.snapToGrid(safeLeft) + 'px';
    el.style.top  = window.snapToGrid(safeTop) + 'px';

    if (cfg.width && cfg.width >= 360) {
        el.style.width = window.snapToGrid(Math.min(cfg.width, maxW - 20)) + 'px';
    }
    if (cfg.height && cfg.height >= 200) {
        el.style.height = window.snapToGrid(Math.min(cfg.height, maxH - 20)) + 'px';
    }
    if (cfg.zIndex && el.id !== 'config-view') {
        el.style.zIndex = cfg.zIndex;
    }
};

window.resetAllPanelLayouts = function() {
    localStorage.removeItem(window.PANEL_STORAGE_KEY);
    window.location.reload();
};

window.makeDraggable = function(el) {
    if (!el) return;
    const handle = el.querySelector('.drag-handle');
    if (!handle) return;

    window.restorePanelLayout(el);

    let isDragging = false;
    let startX = 0, startY = 0, initialX = 0, initialY = 0;

    handle.addEventListener('mousedown', (e) => {
        if (window.innerWidth <= 850 || e.button !== 0 || e.target.closest('button, input, select')) return;
        isDragging = true;

        const rect = el.getBoundingClientRect();
        initialX = el.id === 'config-view' ? rect.left : el.offsetLeft;
        initialY = el.id === 'config-view' ? rect.top : el.offsetTop;

        el.style.transform = 'none';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.left = initialX + 'px';
        el.style.top  = initialY + 'px';

        startX = e.clientX;
        startY = e.clientY;

        document.body.style.userSelect = 'none';
        el.classList.add('is-dragging-grid');

        document.querySelectorAll('.floating-panel').forEach(p => {
            if (p !== el && p.id !== 'config-view') p.style.zIndex = 100;
        });
        if (el.id !== 'config-view') el.style.zIndex = 105;
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;

        const maxLeft = Math.max(0, window.innerWidth - el.offsetWidth);
        const maxTop  = Math.max(0, window.innerHeight - 50);

        const rawX = initialX + (e.clientX - startX);
        const rawY = initialY + (e.clientY - startY);

        const snappedX = Math.max(0, Math.min(maxLeft, window.snapToGrid(rawX)));
        const snappedY = Math.max(0, Math.min(maxTop, window.snapToGrid(rawY)));

        el.style.left = snappedX + 'px';
        el.style.top  = snappedY + 'px';
    });

    document.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        document.body.style.userSelect = '';
        el.classList.remove('is-dragging-grid');
        window.savePanelLayout(el);
    });

    let resizeTimeout = null;
    const ro = new ResizeObserver(() => {
        if (window.innerWidth <= 850 || isDragging || (el.offsetParent === null && el.style.position !== 'fixed')) return;
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            window.savePanelLayout(el);
        }, 250);
    });
    ro.observe(el);
};

// ==========================================
// 3. COMPLETE THEME STUDIO, SAVED THEMES & FLUID SETTINGS UI ENGINE
// ==========================================
window.BUILT_IN_THEMES = {
    emerald: { name: "🌲 Emerald Matrix (Default)", bg: "#050807", panel: "#0b1310", text: "#f8fafc", accent: "#10b981", border: "#163024", textMuted: "#94a3b8", inputBg: "#070d0a", opacity: "82" },
    gilded_obsidian: { name: "✨ Gilded Obsidian (Dark & Amber)", bg: "#09090b", panel: "#121216", text: "#fafafa", accent: "#f59e0b", border: "#27272a", textMuted: "#a1a1aa", inputBg: "#0c0c0e", opacity: "88" },
    blood_moon: { name: "🩸 Crimson Blood Moon", bg: "#090406", panel: "#160a0e", text: "#fff1f2", accent: "#f43f5e", border: "#3b131d", textMuted: "#fda4af", inputBg: "#0d0608", opacity: "86" },
    arcane_void: { name: "🔮 Arcane Amethyst", bg: "#07050c", panel: "#110c1d", text: "#f5f3ff", accent: "#8b5cf6", border: "#291d47", textMuted: "#a78bfa", inputBg: "#090611", opacity: "84" },
    cyber_azure: { name: "⚡ Cyber Azure", bg: "#04080e", panel: "#0a1320", text: "#f0f9ff", accent: "#38bdf8", border: "#172d47", textMuted: "#93c5fd", inputBg: "#060c14", opacity: "82" },
    obsidian_mono: { name: "🌑 Tactical Slate", bg: "#090a0f", panel: "#12141c", text: "#f1f5f9", accent: "#cbd5e1", border: "#222634", textMuted: "#64748b", inputBg: "#0b0d13", opacity: "90" }
};

window.applyCustomTheme = function(cfg = {}) {
    const era = cfg.era || localStorage.getItem('conflictUiEra') || 'modern';
    localStorage.setItem('conflictUiEra', era);

    const linkEl = document.querySelector('link[rel="stylesheet"][href*="style"]');
    if (linkEl) {
        const targetHref = (era === 'medieval') ? 'style-medieval.css' : 'style.css';
        if (linkEl.getAttribute('href') !== targetHref) {
            linkEl.setAttribute('href', targetHref);
        }
    }

    const bg = cfg.bg || localStorage.getItem('themeBg') || '#050807';
    const panel = cfg.panel || localStorage.getItem('themePanel') || '#0b1310';
    const text = cfg.text || localStorage.getItem('themeText') || '#f8fafc';
    const accent = cfg.accent || localStorage.getItem('themeAccent') || '#10b981';
    const border = cfg.border || localStorage.getItem('themeBorder') || '#163024';
    const textMuted = cfg.textMuted || localStorage.getItem('themeTextMuted') || '#94a3b8';
    const inputBg = cfg.inputBg || localStorage.getItem('themeInputBg') || '#070d0a';
    const font = cfg.font || localStorage.getItem('themeFont') || "'Inter', 'Nunito', system-ui, -apple-system, sans-serif";
    const opacityRaw = cfg.opacity !== undefined ? cfg.opacity : (localStorage.getItem('themeOpacity') || '82');
    const opacityNum = Math.max(20, Math.min(100, parseFloat(opacityRaw) || 82));
    const opacity = opacityNum / 100;

    localStorage.setItem('themeBg', bg);
    localStorage.setItem('themePanel', panel);
    localStorage.setItem('themeText', text);
    localStorage.setItem('themeAccent', accent);
    localStorage.setItem('themeBorder', border);
    localStorage.setItem('themeTextMuted', textMuted);
    localStorage.setItem('themeInputBg', inputBg);
    localStorage.setItem('themeFont', font);
    localStorage.setItem('themeOpacity', String(opacityNum));

    const hexToRgb = (hex, fallback = [16, 185, 129]) => {
        const clean = String(hex || '').replace('#', '').trim();
        if (clean.length !== 6) return fallback;
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return [isNaN(r) ? fallback[0] : r, isNaN(g) ? fallback[1] : g, isNaN(b) ? fallback[2] : b];
    };

    const [pr, pg, pb] = hexToRgb(panel, [11, 19, 16]);
    const [ar, ag, ab] = hexToRgb(accent, [16, 185, 129]);
    const [br, bg_c, bb] = hexToRgb(border, [22, 48, 36]);
    const [ir, ig, ib] = hexToRgb(inputBg, [7, 13, 10]);

    const glassPanel = `rgba(${pr}, ${pg}, ${pb}, ${opacity})`;
    const sidebarGlass = `rgba(${pr}, ${pg}, ${pb}, ${Math.min(0.98, opacity + 0.08)})`;
    const modalGlass = `rgba(${pr}, ${pg}, ${pb}, ${Math.max(0.92, opacity)})`;
    const accentGlow = `rgba(${ar}, ${ag}, ${ab}, 0.28)`;
    const accentSubtle = `rgba(${ar}, ${ag}, ${ab}, 0.12)`;
    const borderSoft = `rgba(${br}, ${bg_c}, ${bb}, 0.85)`;
    const inputGlass = `rgba(${ir}, ${ig}, ${ib}, 0.90)`;
    const blurPx = Math.round(6 + (1 - opacity) * 18);

    const root = document.documentElement;
    root.style.setProperty('--bg-base', bg);
    root.style.setProperty('--bg-color', bg);
    root.style.setProperty('--panel-bg', glassPanel);
    root.style.setProperty('--text-main', text);
    root.style.setProperty('--accent-main', accent);
    root.style.setProperty('--border-color', borderSoft);
    root.style.setProperty('--text-muted', textMuted);
    root.style.setProperty('--input-bg', inputGlass);
    root.style.setProperty('--accent-glow', accentGlow);

    let styleEl = document.getElementById('conflict-dynamic-theme-overrides');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'conflict-dynamic-theme-overrides';
        document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
        :root, body {
            --bg-base: ${bg} !important;
            --bg-color: ${bg} !important;
            --panel-bg: ${glassPanel} !important;
            --text-main: ${text} !important;
            --text-muted: ${textMuted} !important;
            --accent-main: ${accent} !important;
            --border-color: ${borderSoft} !important;
            --input-bg: ${inputGlass} !important;
            font-family: ${font} !important;
            color: ${text} !important;
            background-color: ${bg} !important;
        }
        body, input, select, textarea, button { font-family: ${font} !important; }

        .floating-panel, .kokonut-glass, #connected-users-panel {
            background: ${glassPanel} !important;
            backdrop-filter: blur(${blurPx}px) saturate(140%) !important;
            -webkit-backdrop-filter: blur(${blurPx}px) saturate(140%) !important;
            border: 1px solid ${borderSoft} !important;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45) !important;
        }
        .sidebar {
            background: ${sidebarGlass} !important;
            backdrop-filter: blur(${blurPx}px) !important;
            border-right: 1px solid ${borderSoft} !important;
        }
        .drag-handle {
            background: rgba(0, 0, 0, 0.35) !important;
            border-bottom: 1px solid ${borderSoft} !important;
        }
        .kokonut-input, .config-select, .kokonut-select, #chat-input, #yt-url-input {
            background-color: ${inputGlass} !important;
            color: ${text} !important;
            border: 1px solid ${borderSoft} !important;
            border-radius: 8px !important;
            transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
        }
        .kokonut-input:focus, .config-select:focus, .kokonut-select:focus, #chat-input:focus, #yt-url-input:focus {
            border-color: ${accent} !important;
            box-shadow: 0 0 0 2px ${accentGlow} !important;
            outline: none !important;
        }
        .kokonut-slider { accent-color: ${accent} !important; }

        #config-view {
            background: ${modalGlass} !important;
            backdrop-filter: blur(26px) saturate(160%) !important;
            -webkit-backdrop-filter: blur(26px) saturate(160%) !important;
            border: 1px solid ${borderSoft} !important;
            border-radius: 14px !important;
            box-shadow: 0 28px 80px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255,255,255,0.06) !important;
            position: fixed !important;
            width: 820px;
            min-width: 380px !important;
            max-width: 96vw !important;
            min-height: 360px !important;
            max-height: 92vh !important;
            z-index: 2147483600 !important;
            resize: both !important;
            overflow: hidden !important;
            padding: 0 !important;
            box-sizing: border-box !important;
            flex-direction: column !important;
        }
        #config-view:not(.config-grid-open) {
            display: none !important;
        }
        #config-view.config-grid-open {
            display: flex !important;
        }
        #config-view .drag-handle {
            padding: 14px 20px !important;
            cursor: grab !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            flex-shrink: 0 !important;
            width: 100% !important;
        }
        #config-view .panel-content {
            padding: 18px 22px 22px 22px !important;
            overflow-y: auto !important;
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 16px !important;
            width: 100% !important;
            box-sizing: border-box !important;
        }
        #config-view .panel-content > div:first-child {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)) !important;
            gap: 16px !important;
            width: 100% !important;
        }
        #config-view .panel-content > div:first-child > div {
            border-left: none !important;
            padding-left: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 14px !important;
            min-width: 0 !important;
        }
        #config-view::-webkit-scrollbar,
        #config-view .panel-content::-webkit-scrollbar { width: 6px; }
        #config-view::-webkit-scrollbar-thumb,
        #config-view .panel-content::-webkit-scrollbar-thumb { background: ${borderSoft}; border-radius: 6px; }

        #config-view .config-group,
        #config-view .setting-item {
            background: rgba(0, 0, 0, 0.28) !important;
            border: 1px solid ${borderSoft} !important;
            border-radius: 10px !important;
            padding: 15px 16px !important;
            width: 100% !important;
            box-sizing: border-box !important;
            margin: 0 !important;
        }
        #config-view .config-group h3, #config-view .config-group h4 {
            font-size: 11px !important;
            text-transform: uppercase !important;
            letter-spacing: 0.08em !important;
            color: ${accent} !important;
            margin-top: 0 !important;
            margin-bottom: 10px !important;
            font-weight: 800 !important;
        }
        #config-view .color-pickers {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)) !important;
            gap: 8px !important;
            margin-top: 10px !important;
        }
        #config-view .color-pickers label {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            background: ${inputGlass} !important;
            border: 1px solid ${borderSoft} !important;
            padding: 6px 10px !important;
            border-radius: 8px !important;
            font-size: 11.5px !important;
            font-weight: 600 !important;
            color: ${text} !important;
            cursor: pointer !important;
        }
        #config-view .color-pickers label:hover {
            border-color: ${accent} !important;
        }
        #config-view input[type="color"] {
            -webkit-appearance: none !important;
            appearance: none !important;
            width: 22px !important;
            height: 22px !important;
            border: none !important;
            border-radius: 50% !important;
            background: transparent !important;
            cursor: pointer !important;
            padding: 0 !important;
        }
        #config-view input[type="color"]::-webkit-color-swatch-wrapper { padding: 0 !important; }
        #config-view input[type="color"]::-webkit-color-swatch {
            border: 2px solid rgba(255,255,255,0.25) !important;
            border-radius: 50% !important;
        }
        .studio-card-box {
            background: ${accentSubtle};
            border: 1px solid ${borderSoft};
            border-radius: 8px;
            padding: 10px 12px;
        }
    `;

    const syncInput = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    syncInput('color-bg', bg);
    syncInput('color-panel', panel);
    syncInput('color-text', text);
    syncInput('color-accent', accent);
    syncInput('color-border', border);
    syncInput('color-muted', textMuted);
    syncInput('theme-opacity-slider', opacityNum);
    syncInput('theme-font-select', font);
    syncInput('ui-era-select', era);

    const opBadge = document.getElementById('theme-opacity-val');
    if (opBadge) opBadge.textContent = `${Math.round(opacityNum)}%`;
};

window.initThemeStudioUI = function() {
    document.getElementById('quick-era-toggle-btn')?.remove();

    const configView = document.getElementById('config-view');
    const dragHandle = configView?.querySelector('.drag-handle');
    if (dragHandle && !document.getElementById('close-config-modal-btn')) {
        const closeBtn = document.createElement('button');
        closeBtn.id = 'close-config-modal-btn';
        closeBtn.type = 'button';
        closeBtn.className = 'icon-btn kokonut-btn';
        closeBtn.style.cssText = 'padding: 4px 9px; font-size: 13px; margin-left: auto;';
        closeBtn.innerHTML = '✕';
        closeBtn.title = 'Close Settings';
        closeBtn.onclick = () => {
            configView.classList.remove('config-grid-open');
            configView.style.display = 'none';
        };
        dragHandle.appendChild(closeBtn);
    }

    const audioIn = document.getElementById('audio-in-select');
    const rightCol = audioIn?.closest('div[style*="flex: 1"]');
    if (rightCol && !rightCol.classList.contains('config-group')) {
        rightCol.classList.add('config-group');
    }

    const colorPickers = document.querySelector('#config-view .color-pickers');
    if (!colorPickers || document.getElementById('theme-studio-injected')) return;

    const group = colorPickers.closest('.config-group');
    if (!group) return;

    if (!document.getElementById('color-border')) {
        const bLabel = document.createElement('label');
        bLabel.innerHTML = `<span>Border</span> <input type="color" id="color-border">`;
        colorPickers.appendChild(bLabel);
    }
    if (!document.getElementById('color-muted')) {
        const mLabel = document.createElement('label');
        mLabel.innerHTML = `<span>Muted</span> <input type="color" id="color-muted">`;
        colorPickers.appendChild(mLabel);
    }

    const curOpacity = localStorage.getItem('themeOpacity') || '82';

    const studioBox = document.createElement('div');
    studioBox.id = 'theme-studio-injected';
    studioBox.style.cssText = 'display:flex; flex-direction:column; gap:10px; margin-bottom:10px;';
    studioBox.innerHTML = `
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
            <div>
                <label style="font-size:10.5px; color:var(--text-muted); font-weight:700; text-transform:uppercase; letter-spacing:0.05em; display:block; margin-bottom:4px;">UI Style</label>
                <select id="ui-era-select" class="config-select kokonut-select" style="width:100%; padding:7px 10px !important; font-size:12px !important;">
                    <option value="modern">⚡ Modern Cyber-Glass</option>
                    <option value="medieval">🏰 Dark Fantasy Guild</option>
                </select>
            </div>
            <div>
                <label style="font-size:10.5px; color:var(--text-muted); font-weight:700; text-transform:uppercase; letter-spacing:0.05em; display:block; margin-bottom:4px;">Typography</label>
                <select id="theme-font-select" class="config-select kokonut-select" style="width:100%; padding:7px 10px !important; font-size:12px !important;">
                    <option value="'Inter', system-ui, -apple-system, sans-serif">Inter (Crisp Studio)</option>
                    <option value="'Nunito', system-ui, -apple-system, sans-serif">Nunito (Soft Rounded)</option>
                    <option value="'Cinzel', Georgia, serif">Cinzel (Fantasy Engraved)</option>
                    <option value="'JetBrains Mono', monospace">JetBrains Mono (Code)</option>
                </select>
            </div>
        </div>

        <div>
            <label style="font-size:10.5px; color:var(--text-muted); font-weight:700; text-transform:uppercase; letter-spacing:0.05em; display:block; margin-bottom:4px;">Theme Preset</label>
            <div style="display:flex; gap:6px;">
                <select id="theme-preset-select" class="config-select kokonut-select" style="flex:1; padding:7px 10px !important; font-size:12px !important;"></select>
                <button type="button" id="delete-saved-theme-btn" class="outline-btn kokonut-btn" style="padding:6px 10px; color:var(--accent-alert); border-color:var(--accent-alert);" title="Delete Selected Custom Theme">🗑️</button>
            </div>
        </div>

        <div style="display:flex; gap:6px;">
            <input type="text" id="save-theme-name-input" class="kokonut-input" placeholder="Save current colors as preset..." style="flex:1; padding:7px 10px; font-size:12px;">
            <button type="button" id="save-custom-theme-btn" class="secondary-btn kokonut-btn" style="padding:7px 12px; font-size:12px; white-space:nowrap;">💾 Save Preset</button>
        </div>

        <div class="studio-card-box" style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
            <span style="font-size:12px; font-weight:600; color:var(--text-main); white-space:nowrap;">🪟 Panel Glass Opacity</span>
            <input type="range" id="theme-opacity-slider" class="kokonut-slider" min="25" max="100" step="1" value="${curOpacity}" style="flex:1;">
            <span id="theme-opacity-val" style="font-size:12px; font-family:monospace; font-weight:700; color:var(--accent-main); min-width:36px; text-align:right;">${curOpacity}%</span>
        </div>
    `;

    group.insertBefore(studioBox, colorPickers);

    window.refreshThemePresetDropdown = function(selectedKey = '') {
        const sel = document.getElementById('theme-preset-select');
        if (!sel) return;
        const savedCustom = JSON.parse(localStorage.getItem('conflictSavedThemes') || '{}');
        sel.innerHTML = `<option value="">-- Choose Theme Preset --</option>`;

        const builtInGroup = document.createElement('optgroup');
        builtInGroup.label = "Studio Presets";
        Object.entries(window.BUILT_IN_THEMES).forEach(([k, v]) => {
            const opt = document.createElement('option');
            opt.value = `builtin:${k}`;
            opt.textContent = v.name;
            if (selectedKey === `builtin:${k}`) opt.selected = true;
            builtInGroup.appendChild(opt);
        });
        sel.appendChild(builtInGroup);

        const customKeys = Object.keys(savedCustom);
        if (customKeys.length > 0) {
            const customGroup = document.createElement('optgroup');
            customGroup.label = "My Saved Themes";
            customKeys.forEach(name => {
                const opt = document.createElement('option');
                opt.value = `custom:${name}`;
                opt.textContent = `⭐ ${name}`;
                if (selectedKey === `custom:${name}`) opt.selected = true;
                customGroup.appendChild(opt);
            });
            sel.appendChild(customGroup);
        }
    };

    window.refreshThemePresetDropdown();

    document.getElementById('ui-era-select')?.addEventListener('change', (e) => {
        const newEra = e.target.value;
        if (newEra === 'medieval') {
            window.applyCustomTheme({ ...window.BUILT_IN_THEMES.gilded_obsidian, era: 'medieval' });
        } else {
            window.applyCustomTheme({ ...window.BUILT_IN_THEMES.emerald, era: 'modern' });
        }
    });

    document.getElementById('theme-preset-select')?.addEventListener('change', (e) => {
        const val = e.target.value;
        if (!val) return;
        if (val.startsWith('builtin:')) {
            const key = val.replace('builtin:', '');
            const preset = window.BUILT_IN_THEMES[key];
            if (preset) {
                const autoEra = (key === 'gilded_obsidian') ? 'medieval' : (localStorage.getItem('conflictUiEra') || 'modern');
                window.applyCustomTheme({ ...preset, era: autoEra });
            }
        } else if (val.startsWith('custom:')) {
            const name = val.replace('custom:', '');
            const savedCustom = JSON.parse(localStorage.getItem('conflictSavedThemes') || '{}');
            if (savedCustom[name]) {
                window.applyCustomTheme(savedCustom[name]);
            }
        }
    });

    document.getElementById('save-custom-theme-btn')?.addEventListener('click', () => {
        const nameInp = document.getElementById('save-theme-name-input');
        const name = (nameInp?.value || '').trim();
        if (!name) return alert('Enter a name for your custom theme first!');

        const savedCustom = JSON.parse(localStorage.getItem('conflictSavedThemes') || '{}');
        savedCustom[name] = {
            era: document.getElementById('ui-era-select')?.value || 'modern',
            bg: document.getElementById('color-bg')?.value || '#050807',
            panel: document.getElementById('color-panel')?.value || '#0b1310',
            text: document.getElementById('color-text')?.value || '#f8fafc',
            accent: document.getElementById('color-accent')?.value || '#10b981',
            border: document.getElementById('color-border')?.value || '#163024',
            textMuted: document.getElementById('color-muted')?.value || '#94a3b8',
            font: document.getElementById('theme-font-select')?.value || "'Inter', system-ui, -apple-system, sans-serif",
            opacity: document.getElementById('theme-opacity-slider')?.value || '82'
        };
        localStorage.setItem('conflictSavedThemes', JSON.stringify(savedCustom));
        if (nameInp) nameInp.value = '';
        window.refreshThemePresetDropdown(`custom:${name}`);
    });

    document.getElementById('delete-saved-theme-btn')?.addEventListener('click', () => {
        const sel = document.getElementById('theme-preset-select');
        if (!sel || !sel.value.startsWith('custom:')) return;
        const name = sel.value.replace('custom:', '');
        const savedCustom = JSON.parse(localStorage.getItem('conflictSavedThemes') || '{}');
        delete savedCustom[name];
        localStorage.setItem('conflictSavedThemes', JSON.stringify(savedCustom));
        window.refreshThemePresetDropdown();
    });

    const readCurrentPickerConfig = () => ({
        era: document.getElementById('ui-era-select')?.value || localStorage.getItem('conflictUiEra') || 'modern',
        bg: document.getElementById('color-bg')?.value,
        panel: document.getElementById('color-panel')?.value,
        text: document.getElementById('color-text')?.value,
        accent: document.getElementById('color-accent')?.value,
        border: document.getElementById('color-border')?.value,
        textMuted: document.getElementById('color-muted')?.value,
        font: document.getElementById('theme-font-select')?.value,
        opacity: document.getElementById('theme-opacity-slider')?.value
    });

    ['color-bg', 'color-panel', 'color-text', 'color-accent', 'color-border', 'color-muted', 'theme-font-select', 'theme-opacity-slider'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            window.applyCustomTheme(readCurrentPickerConfig());
        });
    });

    const resetThemeBtn = document.getElementById('reset-theme-btn');
    resetThemeBtn?.addEventListener('click', () => {
        window.applyCustomTheme({ ...window.BUILT_IN_THEMES.emerald, era: 'modern', font: "'Inter', system-ui, -apple-system, sans-serif" });
        window.refreshThemePresetDropdown('builtin:emerald');
    });

    if (resetThemeBtn && !document.getElementById('reset-layout-btn')) {
        const resetLayoutBtn = document.createElement('button');
        resetLayoutBtn.id = 'reset-layout-btn';
        resetLayoutBtn.type = 'button';
        resetLayoutBtn.className = 'outline-btn kokonut-btn';
        resetLayoutBtn.style.cssText = 'margin-top: 6px; width: 100%; padding: 7px; font-size:12px;';
        resetLayoutBtn.innerHTML = '📐 Reset Window Positions';
        resetLayoutBtn.onclick = () => window.resetAllPanelLayouts();
        resetThemeBtn.parentNode.appendChild(resetLayoutBtn);
    }
};

window.renderConnectedUsers = function() {
    const listEl = document.getElementById('connected-users-list');
    const titleEl = document.getElementById('connected-users-title');
    if (!listEl || !titleEl) return;
    
    const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
    const inCallTxt = t.inCallBadge || '🎙️ In Call';
    const lanOnlyTxt = t.lanOnlyBadge || '🎮 LAN Active';
    const youTxt = t.youLabel || 'You';
    const membersTxt = t.connectedUsers || '👥 Network Members';

    listEl.innerHTML = '';
    const userIds = Object.keys(window.peerNames);
    titleEl.innerText = `${membersTxt} (${userIds.length + 1})`;
    const membersBtn = document.getElementById('connected-users-btn');
    if (membersBtn) membersBtn.innerText = `${membersTxt} (${userIds.length + 1})`;
    
    const myName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || youTxt;
    const myAvatar = window.getMySyncAvatar();
    const myCallBadge = window.inVoiceCall
        ? `<span style="font-size:10px; color:var(--accent-main); font-weight:bold;">${inCallTxt}</span>`
        : `<span style="font-size:10px; color:var(--text-muted);">${lanOnlyTxt}</span>`;
    
    const localRow = document.createElement('div');
    localRow.className = 'user-card kokonut-card';
    localRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:8px;';
    localRow.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px;">
            <img src="${myAvatar}" style="width:30px; height:30px; border-radius:50%; object-fit:cover; border:2px solid var(--accent-main);">
            <div>
                <div style="font-size:13px; font-weight:bold; color: var(--accent-main);">${myName} (${youTxt}) • ${myCallBadge}</div>
                <div style="font-size:11px; color:var(--text-muted); font-family:monospace; cursor:pointer;" title="Click to copy your Virtual LAN IP" onclick="navigator.clipboard.writeText('${window.myVirtualIp || ''}')">🎮 IP: ${window.myVirtualIp || '10.66.0.x'} 📋</div>
            </div>
        </div>`;
    listEl.appendChild(localRow);

    const activeCallNames = [];
    if (window.inVoiceCall) activeCallNames.push(`${myName} (${youTxt})`);

    userIds.forEach(uid => {
        const isPeerInCall = !!window.peerInCall[uid];
        if (isPeerInCall) activeCallNames.push(window.peerNames[uid]);

        const peerIp = window.peerIps[uid] || 'Online';
        const callBadge = isPeerInCall
            ? `<span style="font-size:10px; color:var(--accent-main); font-weight:bold;">${inCallTxt}</span>`
            : `<span style="font-size:10px; color:var(--text-muted);">${lanOnlyTxt}</span>`;

        const voiceVol = window.peerVolumes?.[uid] !== undefined ? window.peerVolumes[uid] : 100;
        const streamVol = window.streamVolumes?.[uid] !== undefined ? window.streamVolumes[uid] : 85;

        const row = document.createElement('div');
        row.className = 'user-card kokonut-card';
        row.style.cssText = 'display:flex; flex-direction:column; gap:8px; padding:10px;';
        row.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <img src="${window.peerAvatars[uid] || window.defaultAvatar}" style="width:32px; height:32px; border-radius:50%; object-fit:cover; border:1px solid ${isPeerInCall ? 'var(--accent-main)' : 'var(--border-color)'};">
                    <div>
                        <div style="font-size:13px; font-weight:bold; color:var(--text-main);">${window.peerNames[uid]} • ${callBadge}</div>
                        <div style="font-size:11px; color:var(--text-muted); font-family:monospace; cursor:pointer;" title="Click to Copy IP & Test Direct LAN Ping" onclick="window.testPeerLanPing ? window.testPeerLanPing('${peerIp}', this) : navigator.clipboard.writeText('${peerIp}')">🎮 IP: ${peerIp} 📋 ⚡</div>
                    </div>
                </div>
                <button class="icon-btn kokonut-btn btn-vol" data-uid="${uid}" style="display:none;"></button>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; width:100%; background:rgba(0,0,0,0.32); padding:6px 8px; border-radius:8px; border:1px solid var(--border-color);">
                <div style="display:flex; align-items:center; gap:5px;" title="User Voice Volume">
                    <span class="peer-voice-icon" data-uid="${uid}" style="font-size:12px; cursor:pointer; user-select:none;">${voiceVol === 0 ? '🔇' : '🎙️'}</span>
                    <input type="range" class="kokonut-slider peer-voice-slider" data-uid="${uid}" min="0" max="100" value="${voiceVol}" style="flex:1; height:4px; cursor:pointer;">
                    <span class="peer-voice-pct" data-uid="${uid}" style="font-size:10px; font-family:monospace; color:var(--text-main); min-width:28px; text-align:right;">${voiceVol}%</span>
                </div>
                <div style="display:flex; align-items:center; gap:5px; border-left:1px solid var(--border-color); padding-left:8px;" title="Screen Share / Stream Volume">
                    <span class="peer-stream-icon" data-uid="${uid}" style="font-size:12px; cursor:pointer; user-select:none;">${streamVol === 0 ? '🔇' : '📺'}</span>
                    <input type="range" class="kokonut-slider peer-stream-slider" data-uid="${uid}" min="0" max="100" value="${streamVol}" style="flex:1; height:4px; cursor:pointer;">
                    <span class="peer-stream-pct" data-uid="${uid}" style="font-size:10px; font-family:monospace; color:#38bdf8; min-width:28px; text-align:right;">${streamVol}%</span>
                </div>
            </div>`;
        listEl.appendChild(row);

        const vSlider = row.querySelector('.peer-voice-slider');
        const vIcon   = row.querySelector('.peer-voice-icon');
        const sSlider = row.querySelector('.peer-stream-slider');
        const sIcon   = row.querySelector('.peer-stream-icon');

        vSlider?.addEventListener('input', (e) => {
            if (window.setPeerVoiceVolume) window.setPeerVoiceVolume(uid, e.target.value);
        });
        vIcon?.addEventListener('click', () => {
            const cur = window.peerVolumes?.[uid] ?? 100;
            if (cur > 0) {
                row.dataset.prevVoice = String(cur);
                if (window.setPeerVoiceVolume) window.setPeerVoiceVolume(uid, 0);
            } else {
                if (window.setPeerVoiceVolume) window.setPeerVoiceVolume(uid, parseInt(row.dataset.prevVoice || '100', 10));
            }
        });

        sSlider?.addEventListener('input', (e) => {
            if (window.setPeerStreamVolume) window.setPeerStreamVolume(uid, e.target.value);
        });
        sIcon?.addEventListener('click', () => {
            const cur = window.streamVolumes?.[uid] ?? 85;
            if (cur > 0) {
                row.dataset.prevStream = String(cur);
                if (window.setPeerStreamVolume) window.setPeerStreamVolume(uid, 0);
            } else {
                if (window.setPeerStreamVolume) window.setPeerStreamVolume(uid, parseInt(row.dataset.prevStream || '85', 10));
            }
        });
    });

    let lobbyBanner = document.getElementById('call-lobby-banner');
    const actionRow = document.querySelector('#video-grid .action-row');
    if (actionRow && !lobbyBanner) {
        lobbyBanner = document.createElement('div');
        lobbyBanner.id = 'call-lobby-banner';
        lobbyBanner.style.cssText = 'font-size:12px; padding:8px 12px; border-radius:6px; background:rgba(0,0,0,0.35); border:1px solid var(--border-color); margin-bottom:10px;';
        actionRow.parentNode.insertBefore(lobbyBanner, actionRow.nextSibling);
    }
    if (lobbyBanner) {
        if (activeCallNames.length === 0) {
            lobbyBanner.innerHTML = `<span style="color:var(--text-muted);">${t.lobbyEmptyMsg || '🔇 Voice Channel is empty. Click <strong>Join Call</strong> anytime to talk!'}</span>`;
        } else {
            lobbyBanner.innerHTML = `<span style="color:var(--accent-main); font-weight:bold;">${t.lobbyActivePrefix || '🎙️ In Voice Channel'} (${activeCallNames.length}):</span> <span style="color:var(--text-main);">${activeCallNames.join(', ')}</span>`;
        }
    }
};

window.buildSidebarNetworkSwitcher = function() {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar || document.getElementById('network-switcher-box')) return;

    const t = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
    const activeNet = JSON.parse(localStorage.getItem('conflictActiveNetwork') || '{"code":"ROOM","name":"Active Network"}');
    const savedNets = JSON.parse(localStorage.getItem('conflict_networks') || '[]');

    const netSection = document.createElement('div');
    netSection.id = 'network-switcher-box';
    netSection.className = 'sidebar-section';
    netSection.style.cssText = 'border-bottom: 1px solid var(--border-color); padding-bottom: 12px; margin-bottom: 10px;';

    let optionsHtml = '';
    savedNets.forEach(n => {
        const sel = (n.code === activeNet.code && n.name === activeNet.name) ? 'selected' : '';
        optionsHtml += `<option value="${n.code}|||${n.name}" ${sel}>🌐 ${n.name} (${n.code})</option>`;
    });

    netSection.innerHTML = `
        <h4 style="margin-bottom:6px;">${t.activeNetworkTitle || 'Active Network'}</h4>
        <select id="quick-network-select" class="config-select kokonut-select" style="width:100%; margin-bottom:6px; font-weight:bold; font-size:12px;">
            ${optionsHtml}
        </select>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; color:var(--text-muted); background:rgba(0,0,0,0.35); border:1px solid var(--border-color); padding:6px 8px; border-radius:6px; cursor:pointer;" id="copy-net-code-btn">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${t.inviteLabel || 'Invite:'} <strong style="color:var(--text-main);">${activeNet.name}</strong> (<span style="color:var(--accent-main); font-family:monospace;">${activeNet.code}</span>)</span>
            <span style="flex-shrink:0; margin-left:6px;">${t.copyBtn || '📋 Copy'}</span>
        </div>
    `;

    const firstSection = sidebar.querySelector('.sidebar-section');
    sidebar.insertBefore(netSection, firstSection);

    document.getElementById('copy-net-code-btn')?.addEventListener('click', (e) => {
        const curT = window.getCurrentTranslations ? window.getCurrentTranslations() : {};
        navigator.clipboard.writeText(`${activeNet.name} | ${activeNet.code}`);
        const el = e.currentTarget;
        const old = el.innerHTML;
        el.innerHTML = `<span style="color:var(--accent-main); font-weight:bold;">${curT.copiedMsg || '✓ Copied'} "${activeNet.name} | ${activeNet.code}"!</span>`;
        setTimeout(() => { el.innerHTML = old; }, 1800);
    });

    document.getElementById('quick-network-select')?.addEventListener('change', (e) => {
        const [newCode, newName] = e.target.value.split('|||');
        const targetNet = savedNets.find(n => n.code === newCode && n.name === newName) || { code: newCode, name: newName };
        localStorage.setItem('conflictActiveNetwork', JSON.stringify(targetNet));
        window.location.reload();
    });
};

window.bringCropModalToFront = function() {
    const selectors = [
        '#crop-modal', '#avatar-crop-modal', '#cropper-modal', '#avatar-modal',
        '.crop-modal', '[id*="crop"]', '[class*="crop-modal"]'
    ];
    document.querySelectorAll(selectors.join(',')).forEach(el => {
        if (!el || el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.tagName === 'IMG') return;
        const cs = window.getComputedStyle(el);
        if (cs.display !== 'none' && (cs.position === 'fixed' || cs.position === 'absolute' || el.id.includes('modal'))) {
            if (el.parentElement !== document.body && el.id.includes('modal')) {
                document.body.appendChild(el);
            }
            el.style.zIndex = '2147483647';
            const btn = el.querySelector('button');
            if (btn) btn.focus();
        }
    });
};

window._appWindowFullscreen = true;
document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
        e.preventDefault();
        window._appWindowFullscreen = !window._appWindowFullscreen;
        if (window.__TAURI__?.core?.invoke) {
            window.__TAURI__.core.invoke('set_window_fullscreen', { fullscreen: window._appWindowFullscreen }).catch(() => {});
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    window.buildSidebarNetworkSwitcher();
    window.initThemeStudioUI();
    window.applyCustomTheme({});
    setTimeout(() => { if (window.renderConnectedUsers) window.renderConnectedUsers(); }, 500);

    const configView = document.getElementById('config-view');
    if (configView && configView.parentElement !== document.body) {
        document.body.appendChild(configView);
    }

    if (window.makeDraggable) {
        document.querySelectorAll('.floating-panel').forEach(window.makeDraggable);
    }

    document.addEventListener('change', (e) => {
        if (e.target && e.target.type === 'file') {
            setTimeout(window.bringCropModalToFront, 50);
            setTimeout(window.bringCropModalToFront, 200);
        }
    }, true);

    const modalObserver = new MutationObserver(() => {
        window.bringCropModalToFront();
    });
    modalObserver.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });

    const tabs = document.querySelectorAll('.tab-btn');
    const views = document.querySelectorAll('.content-wrapper');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            views.forEach(v => { v.style.display = 'none'; v.style.opacity = 0; });

            tab.classList.add('active');
            const targetId = tab.getAttribute('data-tab') + '-view';
            const targetView = document.getElementById(targetId);
            
            if (targetView) {
                targetView.style.display = targetId === 'main-view' ? 'block' : 'flex';
                setTimeout(() => targetView.style.opacity = 1, 50);
                if (targetId === 'rpg-view' && window.updateCamera) setTimeout(window.updateCamera, 100);
            }
        });
    });

    async function loadDevices() {
        if (window.syncHardwareDevices) {
            await window.syncHardwareDevices(true);
            return;
        }
        try {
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

            devices.forEach(device => {
                const opt = document.createElement('option');
                opt.value = device.deviceId;
                opt.text = device.label || `${device.kind} (${device.deviceId.slice(0,5) || 'default'}…)`;
                if (device.kind === 'audioinput' && audioIn) {
                    if (device.deviceId === savedMic) opt.selected = true;
                    audioIn.appendChild(opt);
                } else if (device.kind === 'audiooutput' && audioOut) {
                    if (device.deviceId === savedOut) opt.selected = true;
                    audioOut.appendChild(opt);
                } else if (device.kind === 'videoinput' && videoIn) {
                    if (device.deviceId === savedCam) opt.selected = true;
                    videoIn.appendChild(opt);
                }
            });
        } catch (e) {}
    }

    document.getElementById('refresh-devices-btn')?.addEventListener('click', loadDevices);

    document.getElementById('settings-btn')?.addEventListener('click', () => { 
        if (configView) {
            if (configView.parentElement !== document.body) {
                document.body.appendChild(configView);
            }
            const isHidden = configView.style.display === 'none' || !configView.classList.contains('config-grid-open');
            if (isHidden) {
                const saved = JSON.parse(localStorage.getItem(window.PANEL_STORAGE_KEY) || '{}');
                if (!saved['config-view']) {
                    const w = Math.min(820, window.innerWidth * 0.92);
                    const h = Math.min(640, window.innerHeight * 0.86);
                    configView.style.width = w + 'px';
                    configView.style.left = Math.max(20, Math.round((window.innerWidth - w) / 2)) + 'px';
                    configView.style.top = Math.max(20, Math.round((window.innerHeight - h) / 2)) + 'px';
                }
                configView.classList.add('config-grid-open');
                configView.style.display = 'flex';
                loadDevices();
            } else {
                configView.classList.remove('config-grid-open');
                configView.style.display = 'none';
            }
        }
    });

    document.getElementById('save-theme-btn')?.addEventListener('click', async () => {
        const langSelect = document.getElementById('language-select');
        if (langSelect && langSelect.value && window.applyLang) window.applyLang(langSelect.value);

        const newName = document.getElementById('username-input')?.value.trim();
        if (newName) {
            const dispName = document.getElementById('display-username');
            if (dispName) dispName.textContent = newName; 
            localStorage.setItem('appUsername', newName);
        }

        const chosenMic = document.getElementById('audio-in-select')?.value;
        const chosenOut = document.getElementById('audio-out-select')?.value;
        const chosenCam = document.getElementById('video-in-select')?.value;

        if (chosenMic) {
            localStorage.setItem('appAudioIn', chosenMic);
            if (window.switchMicrophoneDeviceLive) await window.switchMicrophoneDeviceLive(chosenMic);
        }
        if (chosenOut) {
            localStorage.setItem('appAudioOut', chosenOut);
            if (window.applyOutputDeviceSink) await window.applyOutputDeviceSink(chosenOut);
        }
        if (chosenCam) {
            localStorage.setItem('appVideoIn', chosenCam);
        }

        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            const currentName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'User';
            window.socket.send(JSON.stringify({
                action: 'presence',
                targetId: null,
                userId: window.myId,
                username: currentName,
                avatar: window.getMySyncAvatar(),
                avatarImg: window.getMySyncAvatar(),
                virtualIp: window.myVirtualIp,
                inCall: window.inVoiceCall,
                ts: Date.now()
            }));
        }
        if (window.renderConnectedUsers) window.renderConnectedUsers();
        if (configView) {
            configView.classList.remove('config-grid-open');
            configView.style.display = 'none';
        }
    });

    document.getElementById('connected-users-btn')?.addEventListener('click', () => { 
        const p = document.getElementById('connected-users-panel'); 
        if (p) {
            p.style.display = p.style.display === 'none' ? 'block' : 'none'; 
            if (p.style.display === 'block' && window.renderConnectedUsers) window.renderConnectedUsers(); 
        }
    });

    document.getElementById('leave-room-btn')?.addEventListener('click', async () => { 
        if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
            try { await window.__TAURI__.core.invoke('stop_virtual_lan'); } catch (e) {}
        }
        window.location.href = 'index.html'; 
    });

    const savedName = localStorage.getItem('appUsername'); 
    if (savedName) { 
        const du = document.getElementById('display-username'); if(du) du.textContent = savedName; 
        const ui = document.getElementById('username-input'); if(ui) ui.value = savedName; 
    }
    const savedAvatar = localStorage.getItem('appAvatar'); 
    if (savedAvatar) { 
        const ua = document.getElementById('user-avatar'); if(ua) ua.src = savedAvatar; 
        const cap = document.getElementById('config-avatar-preview'); if(cap) cap.src = savedAvatar; 
    }
});

// ==========================================
// 4. TAURI DISK VAULT, AI AUDIO, UDP MESH & GLOBAL HOTKEYS BRIDGE
// ==========================================
(function initTauriVaultAndHotkeys() {
    if (!window.__TAURI__ || !window.__TAURI__.core) return;
    const { invoke } = window.__TAURI__.core;
    const { listen } = window.__TAURI__.event || {};

    window._rustVaultMemCache = {};
    const origSetItem = Storage.prototype.setItem;
    const origGetItem = Storage.prototype.getItem;
    const origRemoveItem = Storage.prototype.removeItem;

    Storage.prototype.setItem = function(key, val) {
        const strVal = String(val);
        window._rustVaultMemCache[key] = strVal;
        try {
            origSetItem.call(this, key, strVal);
        } catch (quotaErr) {
            console.info(`[Vault] Stored large asset '${key}' (${Math.round(strVal.length / 1024)} KB) directly to disk.`);
        }
        invoke('vault_save_item', { key: String(key), value: strVal }).catch(() => {});
    };

    Storage.prototype.getItem = function(key) {
        if (Object.prototype.hasOwnProperty.call(window._rustVaultMemCache, key)) {
            return window._rustVaultMemCache[key];
        }
        return origGetItem.call(this, key);
    };

    Storage.prototype.removeItem = function(key) {
        delete window._rustVaultMemCache[key];
        origRemoveItem.call(this, key);
        invoke('vault_remove_item', { key: String(key) }).catch(() => {});
    };

    invoke('vault_load_all').then((entries) => {
        if (!entries) return;
        const currentActiveNet = origGetItem.call(localStorage, 'conflictActiveNetwork');
        Object.entries(entries).forEach(([k, v]) => {
            if (k === 'conflictActiveNetwork' && currentActiveNet) return;
            window._rustVaultMemCache[k] = v;
            try { origSetItem.call(localStorage, k, v); } catch (e) {}
        });
    }).catch(() => {});

    window.isDeafened = false;
    window.toggleGlobalDeafen = function() {
        window.isDeafened = !window.isDeafened;
        document.querySelectorAll('audio[id^="audio-"]').forEach(a => {
            a.muted = window.isDeafened;
        });
        if (window.isDeafened && !window.isMuted) {
            document.getElementById('mute-mic-btn')?.click();
        }
        if (window.addChatLine) {
            window.addChatLine('System', window.isDeafened ? '🔇 **Deafened** (All incoming voice & stream audio muted).' : '🔊 **Undeafened** (Audio restored).', 'system');
        }
    };

    if (typeof listen === 'function') {
        listen('global-toggle-mute', () => {
            const muteBtn = document.getElementById('mute-mic-btn');
            if (muteBtn && !muteBtn.disabled) muteBtn.click();
        });

        listen('global-toggle-deafen', () => {
            window.toggleGlobalDeafen();
        });

        listen('global-soundboard-trigger', (event) => {
            const idx = event.payload;
            const pads = document.querySelectorAll('#soundboard-buttons button');
            if (pads && pads[idx]) pads[idx].click();
        });

        listen('global-ptt-state', (event) => {
            if (!window.inVoiceCall || !window.pttModeEnabled) return;
            const isPressed = !!event.payload;
            const muteBtn = document.getElementById('mute-mic-btn');
            if (isPressed && window.isMuted && muteBtn) {
                muteBtn.click();
            } else if (!isPressed && !window.isMuted && muteBtn) {
                muteBtn.click();
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        const gateSlider = document.getElementById('noise-gate-slider');
        if (gateSlider && !document.getElementById('rust-rnnoise-toggle')) {
            const wrap = document.createElement('div');
            wrap.style.cssText = 'margin-top: 12px; padding: 10px; border-radius: 6px; background: rgba(16, 185, 129, 0.08); border: 1px solid var(--border-color); display:flex; flex-direction:column; gap:6px;';
            wrap.innerHTML = `
                <label style="display:flex; align-items:center; gap:8px; font-size:12px; font-weight:bold; color:var(--accent-main); cursor:pointer;">
                    <input type="checkbox" id="rust-rnnoise-toggle" checked style="width:15px; height:15px; accent-color:var(--accent-main);">
                    🎙️ RNNoise AI Denoiser (Zero-CPU)
                </label>
                <label style="display:flex; align-items:center; gap:8px; font-size:12px; font-weight:bold; color:var(--text-main); cursor:pointer;">
                    <input type="checkbox" id="rust-ptt-toggle" style="width:15px; height:15px; accent-color:var(--accent-main);" onchange="window.pttModeEnabled = this.checked; if(this.checked && !window.isMuted) document.getElementById('mute-mic-btn')?.click();">
                    ⚡ Push-to-Talk Mode (Hold <strong style="color:var(--accent-main); font-family:monospace;">Ctrl + Space</strong> to Talk)
                </label>
                <div style="font-size:11px; color:var(--text-muted); line-height:1.5;">
                    <div>🎙️ In-Game Mute: <strong style="color:var(--text-main); font-family:monospace;">Ctrl + Shift + M</strong></div>
                    <div>🔇 In-Game Deafen: <strong style="color:var(--text-main); font-family:monospace;">Ctrl + Shift + D</strong></div>
                    <div>🔊 In-Game Soundboard: <strong style="color:var(--text-main); font-family:monospace;">Ctrl + Shift + 1–9</strong></div>
                </div>
                <div style="display:flex; gap:6px; margin-top:4px; padding-top:6px; border-top:1px solid var(--border-color);">
                    <button type="button" id="vault-export-btn" class="secondary-btn kokonut-btn" style="flex:1; padding:6px; font-size:11px;">💾 Export Vault (.cfl)</button>
                    <button type="button" id="vault-import-btn" class="secondary-btn kokonut-btn" style="flex:1; padding:6px; font-size:11px;">📂 Import Vault</button>
                    <input type="file" id="vault-import-input" accept=".cfl,.json" style="display:none;">
                </div>
            `;
            gateSlider.parentNode.appendChild(wrap);

            document.getElementById('rust-rnnoise-toggle')?.addEventListener('change', (e) => {
                invoke('set_rust_audio_params', { muted: null, rnnoise: e.target.checked, gateThreshold: null }).catch(() => {});
                if (window._updateVoiceWorkletConfig) window._updateVoiceWorkletConfig();
            });

            gateSlider.addEventListener('input', (e) => {
                invoke('set_rust_audio_params', { muted: null, rnnoise: null, gateThreshold: parseFloat(e.target.value) || 0.008 }).catch(() => {});
            });

            document.getElementById('vault-export-btn')?.addEventListener('click', async () => {
                try {
                    for (let i = 0; i < localStorage.length; i++) {
                        const k = localStorage.key(i);
                        if (k) await invoke('vault_save_item', { key: k, value: localStorage.getItem(k) || '' });
                    }
                    const jsonStr = await invoke('vault_export_bundle');
                    const blob = new Blob([jsonStr], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `conflict-campaign-vault-${new Date().toISOString().slice(0,10)}.cfl`;
                    a.click();
                } catch (e) {
                    console.error('Vault export error:', e);
                }
            });

            const importInput = document.getElementById('vault-import-input');
            document.getElementById('vault-import-btn')?.addEventListener('click', () => importInput?.click());
            importInput?.addEventListener('change', (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async (ev) => {
                    try {
                        const bundleStr = String(ev.target.result || '');
                        await invoke('vault_import_bundle', { jsonBundle: bundleStr });
                        const parsed = JSON.parse(bundleStr);
                        if (parsed && parsed.entries) {
                            Object.entries(parsed.entries).forEach(([k, v]) => {
                                window._rustVaultMemCache[k] = v;
                                try { origSetItem.call(localStorage, k, v); } catch (err) {}
                            });
                        }
                        window.location.reload();
                    } catch (err) {
                        alert('Invalid .cfl vault file!');
                    }
                };
                reader.readAsText(file);
            });
        }
    });

    window.testPeerLanPing = async function(peerIp, badgeEl) {
        navigator.clipboard.writeText(peerIp || '');
        if (!peerIp || !peerIp.startsWith('10.66.0.')) return;
        const oldTxt = badgeEl ? badgeEl.innerHTML : '';
        if (badgeEl) badgeEl.innerHTML = `⚡ Pinging ${peerIp}...`;
        try {
            const res = await invoke('ping_virtual_lan_peer', { targetIp: peerIp });
            if (badgeEl) {
                badgeEl.innerHTML = `${res} (Copied 📋)`;
                setTimeout(() => { badgeEl.innerHTML = oldTxt; }, 4000);
            }
        } catch (e) {
            if (badgeEl) badgeEl.innerHTML = oldTxt;
        }
    };

    window.myUdpEndpoint = null;
    window.peerUdpRtt = {};

    invoke('start_udp_mesh', { myUserId: window.myId }).then((pubEp) => {
        if (pubEp) {
            window.myUdpEndpoint = pubEp;
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({
                    action: 'udp_endpoint',
                    userId: window.myId,
                    endpoint: pubEp,
                    ts: Date.now()
                }));
            }
        }
    }).catch(() => {});

    if (typeof listen === 'function') {
        listen('udp-peer-verified', (ev) => {
            const { user_id, rtt_ms } = ev.payload || {};
            if (user_id) {
                window.peerUdpRtt[user_id] = rtt_ms;
            }
        });
    }

    window.socket?.addEventListener('message', (ev) => {
        try {
            const data = JSON.parse(ev.data);
            if (data.action === 'udp_endpoint' && data.userId !== window.myId && data.endpoint) {
                invoke('register_udp_peer', {
                    userId: data.userId,
                    endpoint: data.endpoint,
                    myUserId: window.myId
                }).catch(() => {});
            } else if (data.action === 'join' && data.userId !== window.myId && window.myUdpEndpoint) {
                window.socket.send(JSON.stringify({
                    action: 'udp_endpoint',
                    userId: window.myId,
                    endpoint: window.myUdpEndpoint,
                    ts: Date.now()
                }));
            }
        } catch (e) {}
    });

    document.addEventListener('DOMContentLoaded', () => {
        const mediaHandle = document.querySelector('#drag-media .drag-handle');
        if (mediaHandle && !document.getElementById('rust-direct-yt-btn')) {
            const directBtn = document.createElement('button');
            directBtn.id = 'rust-direct-yt-btn';
            directBtn.type = 'button';
            directBtn.className = 'secondary-btn kokonut-btn';
            directBtn.style.cssText = 'padding: 3px 8px; font-size: 11px; margin-left: auto; margin-right: 8px;';
            directBtn.title = 'If a YouTube song is blocked from embedding, click to stream it directly!';
            directBtn.innerHTML = '🎵 Fix Blocked Track';
            directBtn.onclick = async () => {
                const curItem = window.ytQueue?.[window.currentQueueIndex] || window.ytQueue?.[0];
                const vidId = curItem?.id;
                if (!vidId) return;
                directBtn.innerHTML = '⏳ Resolving...';
                try {
                    const stream = await invoke('resolve_yt_audio', { videoId: vidId });
                    if (stream && stream.audio_url) {
                        let aud = document.getElementById('rust-direct-jukebox-audio');
                        if (!aud) {
                            aud = document.createElement('audio');
                            aud.id = 'rust-direct-jukebox-audio';
                            aud.controls = true;
                            aud.style.cssText = 'width:100%; margin-top:8px; height:36px;';
                            document.querySelector('#drag-media .panel-content')?.appendChild(aud);
                        }
                        aud.src = stream.audio_url;
                        aud.volume = parseFloat(document.getElementById('ytVolumeSlider')?.value || '0.5');
                        aud.play().catch(() => {});
                        directBtn.innerHTML = '🟢 Playing Direct';
                        setTimeout(() => { directBtn.innerHTML = '🎵 Fix Blocked Track'; }, 3000);
                    }
                } catch (e) {
                    directBtn.innerHTML = '⚠️ Try Another URL';
                    setTimeout(() => { directBtn.innerHTML = '🎵 Fix Blocked Track'; }, 2500);
                }
            };
            mediaHandle.insertBefore(directBtn, mediaHandle.querySelector('.grip'));
        }
    });
})();

// ==========================================
// 5. PHASE 4: NEXT-GEN VTT ENGINE (MULTI-MODE VISION SHROUDS, SOFT ORGANIC MIST & OBJECT-CENTERED LIGHT)
// ==========================================
(function initPhase4VttEngine() {
    window.vttWeatherState = 'none';
    window.vttShroudMode = 'none';
    window.vttFogEnabled = false;
    window.vttShroudDensity = 0.72;
    window.vttTorchRadius = 220;

    let fxCanvas = null;
    let fxCtx = null;
    let particles = [];
    let fogClouds = [];

    function createParticles(count = 160) {
        const w = window.mapWidth || 2000;
        const h = window.mapHeight || 1400;
        particles = [];
        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * w,
                y: Math.random() * h,
                vx: (Math.random() - 0.5) * 2,
                vy: Math.random() * 5 + 2,
                size: Math.random() * 3 + 1,
                alpha: Math.random() * 0.65 + 0.25,
                phase: Math.random() * Math.PI * 2
            });
        }

        fogClouds = [];
        for (let i = 0; i < 38; i++) {
            fogClouds.push({
                x: Math.random() * w,
                y: Math.random() * h,
                vx: (Math.random() * 0.22 + 0.05) * (Math.random() < 0.5 ? 1 : -1),
                vy: (Math.random() - 0.5) * 0.08,
                radius: 320 + Math.random() * 380,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    window.broadcastVttFx = function() {
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({
                action: 'vtt_fx_sync',
                userId: window.myId,
                weather: window.vttWeatherState,
                shroud: window.vttShroudMode,
                fog: window.vttShroudMode !== 'none',
                density: window.vttShroudDensity,
                radius: window.vttTorchRadius,
                ts: Date.now()
            }));
        }
    };

    window.applyIncomingVttFx = function(data) {
        if (!data) return;
        if (data.weather !== undefined) {
            window.vttWeatherState = data.weather;
            const wSel = document.getElementById('vtt-weather-select');
            if (wSel) wSel.value = data.weather;
        }
        if (data.shroud !== undefined) {
            window.vttShroudMode = data.shroud;
            window.vttFogEnabled = data.shroud !== 'none';
            const sSel = document.getElementById('vtt-shroud-select');
            if (sSel) sSel.value = data.shroud;
        } else if (data.fog !== undefined) {
            window.vttShroudMode = data.fog ? (window.vttShroudMode === 'none' ? 'mist' : window.vttShroudMode) : 'none';
            window.vttFogEnabled = !!data.fog;
            const sSel = document.getElementById('vtt-shroud-select');
            if (sSel) sSel.value = window.vttShroudMode;
        }
        if (data.density !== undefined) {
            window.vttShroudDensity = Math.max(0.15, Math.min(1.0, parseFloat(data.density) || 0.72));
            const dSlider = document.getElementById('vtt-shroud-density-slider');
            if (dSlider) dSlider.value = String(Math.round(window.vttShroudDensity * 100));
        }
        if (data.radius !== undefined) {
            window.vttTorchRadius = parseInt(data.radius, 10) || 220;
            const rSlider = document.getElementById('vtt-torch-radius-slider');
            if (rSlider) rSlider.value = String(window.vttTorchRadius);
        }
    };

    function getLitMapObjects(ts) {
        const litObjects = [];
        if (!fxCanvas) return litObjects;

        const canvasRect = fxCanvas.getBoundingClientRect();
        if (canvasRect.width <= 0 || canvasRect.height <= 0) return litObjects;

        const scaleX = fxCanvas.width / canvasRect.width;
        const scaleY = fxCanvas.height / canvasRect.height;

        const flicker = 1 + Math.sin(ts * 0.011) * 0.022 + Math.cos(ts * 0.023) * 0.012;
        const globalScale = (window.vttTorchRadius || 220) / 220;

        const tokens = document.querySelectorAll('#token-layer [id^="map-token-"]');
        tokens.forEach(tok => {
            if (tok.style.display === 'none' || (tok.classList.contains('is-hidden') && !window.isDM)) return;
            const tokenId = tok.id.replace('map-token-', '');
            const asset = window.mapAssets ? window.mapAssets[tokenId] : null;

            if (!asset || !asset.hasLight) return;

            const imgEl = tok.querySelector('.asset-img') || tok;
            const rect = imgEl.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;

            const tx = ((rect.left + rect.width / 2) - canvasRect.left) * scaleX;
            const ty = ((rect.top + rect.height / 2) - canvasRect.top) * scaleY;

            const w = rect.width * scaleX;
            const h = rect.height * scaleY;

            const objSize = Math.max(30, Math.max(w, h));
            const mult = asset.lightMult || 3.2;
            const radius = objSize * mult * globalScale * flicker;

            litObjects.push({ tx, ty, w, h, radius });
        });
        return litObjects;
    }

    function renderVttFxFrame(ts) {
        requestAnimationFrame(renderVttFxFrame);
        if (!fxCanvas || !fxCtx) return;

        const rpgView = document.getElementById('rpg-view');
        if (!rpgView || rpgView.style.display === 'none') return;

        const mapLayer = document.getElementById('vtt-map-layer');
        const w = (mapLayer ? mapLayer.offsetWidth : 0) || window.mapWidth || 2000;
        const h = (mapLayer ? mapLayer.offsetHeight : 0) || window.mapHeight || 1400;

        if (fxCanvas.width !== w || fxCanvas.height !== h) {
            fxCanvas.width = w;
            fxCanvas.height = h;
            createParticles(160);
        }

        fxCtx.clearRect(0, 0, w, h);

        const weather = window.vttWeatherState;
        const shroud = window.vttShroudMode !== 'none'
            ? window.vttShroudMode
            : (weather === 'fog' ? 'mist' : 'none');
        const density = window.vttShroudDensity ?? 0.72;
        const litObjects = getLitMapObjects(ts);

        if (shroud !== 'none') {
            fxCtx.save();

            const effDensity = window.isDM ? Math.min(0.45, density * 0.55) : density;

            const SHROUD_PALETTES = {
                mist: {
                    base: `rgba(185, 200, 215, ${effDensity * 0.52})`,
                    cloudInner: (a) => `rgba(226, 232, 240, ${a * 0.28})`,
                    cloudMid: (a) => `rgba(148, 163, 184, ${a * 0.14})`,
                    useClouds: true
                },
                darkness: {
                    base: `rgba(3, 5, 9, ${Math.min(0.98, effDensity * 1.12)})`,
                    useClouds: false
                },
                twilight: {
                    base: `rgba(15, 18, 42, ${effDensity * 0.82})`,
                    cloudInner: (a) => `rgba(49, 46, 129, ${a * 0.22})`,
                    cloudMid: (a) => `rgba(30, 27, 75, ${a * 0.12})`,
                    useClouds: true
                },
                smoke: {
                    base: `rgba(24, 20, 18, ${effDensity * 0.78})`,
                    cloudInner: (a) => `rgba(87, 76, 68, ${a * 0.30})`,
                    cloudMid: (a) => `rgba(41, 37, 36, ${a * 0.16})`,
                    useClouds: true
                },
                abyss: {
                    base: `rgba(12, 5, 24, ${effDensity * 0.88})`,
                    cloudInner: (a) => `rgba(109, 40, 217, ${a * 0.25})`,
                    cloudMid: (a) => `rgba(59, 7, 100, ${a * 0.14})`,
                    useClouds: true
                }
            };

            const pal = SHROUD_PALETTES[shroud] || SHROUD_PALETTES.mist;

            fxCtx.fillStyle = pal.base;
            fxCtx.fillRect(0, 0, w, h);

            if (pal.useClouds) {
                for (let i = 0; i < fogClouds.length; i++) {
                    const c = fogClouds[i];
                    c.x += c.vx;
                    c.y += c.vy;
                    if (c.x < -c.radius) c.x = w + c.radius;
                    if (c.x > w + c.radius) c.x = -c.radius;
                    if (c.y < -c.radius) c.y = h + c.radius;
                    if (c.y > h + c.radius) c.y = -c.radius;

                    const pulse = 0.65 + 0.35 * Math.sin(ts * 0.0008 + c.phase);
                    const alphaScale = effDensity * pulse;

                    const grad = fxCtx.createRadialGradient(c.x, c.y, c.radius * 0.05, c.x, c.y, c.radius);
                    grad.addColorStop(0, pal.cloudInner(alphaScale));
                    grad.addColorStop(0.5, pal.cloudMid(alphaScale));
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                    fxCtx.fillStyle = grad;
                    fxCtx.beginPath();
                    fxCtx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
                    fxCtx.fill();
                }
            }

            if (litObjects.length > 0) {
                fxCtx.globalCompositeOperation = 'destination-out';
                litObjects.forEach(obj => {
                    const grad = fxCtx.createRadialGradient(
                        obj.tx, obj.ty, obj.radius * 0.10,
                        obj.tx, obj.ty, obj.radius
                    );
                    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
                    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.90)');
                    grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.40)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                    fxCtx.fillStyle = grad;
                    fxCtx.beginPath();
                    fxCtx.arc(obj.tx, obj.ty, obj.radius, 0, Math.PI * 2);
                    fxCtx.fill();
                });
            }

            fxCtx.restore();
        }

        if (litObjects.length > 0) {
            fxCtx.save();
            fxCtx.globalCompositeOperation = 'source-over';
            litObjects.forEach(obj => {
                const tint = fxCtx.createRadialGradient(
                    obj.tx, obj.ty, Math.max(4, Math.min(obj.w, obj.h) * 0.1),
                    obj.tx, obj.ty, obj.radius * 0.9
                );
                tint.addColorStop(0, 'rgba(251, 191, 36, 0.20)');
                tint.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
                tint.addColorStop(1, 'rgba(251, 191, 36, 0)');
                fxCtx.fillStyle = tint;
                fxCtx.beginPath();
                fxCtx.arc(obj.tx, obj.ty, obj.radius * 0.9, 0, Math.PI * 2);
                fxCtx.fill();

                if (window.isDM) {
                    fxCtx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
                    fxCtx.lineWidth = 1.5;
                    fxCtx.setLineDash([6, 6]);
                    fxCtx.beginPath();
                    fxCtx.arc(obj.tx, obj.ty, obj.radius * 0.92, 0, Math.PI * 2);
                    fxCtx.stroke();
                    fxCtx.setLineDash([]);
                }
            });
            fxCtx.restore();
        }

        if (weather === 'rain') {
            fxCtx.strokeStyle = 'rgba(148, 197, 255, 0.52)';
            fxCtx.lineWidth = 1.6;
            fxCtx.beginPath();
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                fxCtx.moveTo(p.x, p.y);
                fxCtx.lineTo(p.x - 4, p.y + 18);
                p.x -= 4.5;
                p.y += 19;
                if (p.y > h) { p.y = -20; p.x = Math.random() * w; }
                if (p.x < 0) p.x = w;
            }
            fxCtx.stroke();
        } else if (weather === 'snow') {
            fxCtx.fillStyle = 'rgba(241, 245, 249, 0.8)';
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.x += Math.sin(ts * 0.0015 + p.phase) * 1.1;
                p.y += p.vy * 0.45;
                if (p.y > h) { p.y = -10; p.x = Math.random() * w; }
                fxCtx.beginPath();
                fxCtx.arc(p.x, p.y, p.size * 1.1, 0, Math.PI * 2);
                fxCtx.fill();
            }
        } else if (weather === 'embers') {
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.x += Math.sin(ts * 0.002 + p.phase) * 1.4;
                p.y -= p.vy * 0.55;
                if (p.y < 0) { p.y = h + 10; p.x = Math.random() * w; }
                const glow = 0.4 + 0.4 * Math.sin(ts * 0.006 + p.phase);
                fxCtx.fillStyle = `rgba(251, 146, 60, ${glow})`;
                fxCtx.beginPath();
                fxCtx.arc(p.x, p.y, p.size * 1.2, 0, Math.PI * 2);
                fxCtx.fill();
            }
        } else if (weather === 'bloodmoon') {
            fxCtx.fillStyle = 'rgba(185, 28, 28, 0.18)';
            fxCtx.fillRect(0, 0, w, h);
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const mapStage = document.getElementById('vtt-map-layer') || document.getElementById('token-layer')?.parentElement;
        if (mapStage && !document.getElementById('vtt-fx-canvas')) {
            fxCanvas = document.createElement('canvas');
            fxCanvas.id = 'vtt-fx-canvas';
            fxCanvas.width = window.mapWidth || 2000;
            fxCanvas.height = window.mapHeight || 1400;
            fxCanvas.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:15;';
            mapStage.appendChild(fxCanvas);
            fxCtx = fxCanvas.getContext('2d');
            createParticles(160);
            requestAnimationFrame(renderVttFxFrame);
        }

        const rpgView = document.getElementById('rpg-view');
        if (rpgView && !document.getElementById('vtt-phase4-toolbar')) {
            const bar = document.createElement('div');
            bar.id = 'vtt-phase4-toolbar';
            bar.style.cssText = 'position:absolute; bottom:68px; left:50%; transform:translateX(-50%); z-index:120; display:flex; align-items:center; gap:8px; padding:6px 12px; border-radius:10px; background:var(--panel-bg); border:1px solid var(--border-color); backdrop-filter:blur(10px); box-shadow:0 8px 24px rgba(0,0,0,0.55); flex-wrap:wrap; justify-content:center;';
            bar.innerHTML = `
                <span style="font-size:11px; font-weight:bold; color:var(--accent-main); white-space:nowrap;">🌦️ Weather:</span>
                <select id="vtt-weather-select" class="config-select kokonut-select" style="padding:4px 8px !important; font-size:11.5px !important; width:auto;">
                    <option value="none">☀️ Clear Skies</option>
                    <option value="rain">🌧️ Storm Rain</option>
                    <option value="snow">❄️ Blizzard Snow</option>
                    <option value="embers">🔥 Hellfire Embers</option>
                    <option value="bloodmoon">🩸 Blood Moon Tint</option>
                </select>

                <div style="width:1px; height:18px; background:var(--border-color);"></div>

                <span style="font-size:11px; font-weight:bold; color:#fbbf24; white-space:nowrap;">👁️ Vision Shroud:</span>
                <select id="vtt-shroud-select" class="config-select kokonut-select" style="padding:4px 8px !important; font-size:11.5px !important; width:auto;" title="Choose how vision is obstructed on the map">
                    <option value="none">👁️ Clear Vision (None)</option>
                    <option value="mist">🌫️ Soft Drifting Mist (Fog)</option>
                    <option value="darkness">🌑 Pitch Dungeon Darkness</option>
                    <option value="twilight">🌙 Magical Twilight (Gloom)</option>
                    <option value="smoke">💨 Choking Ash & Smoke</option>
                    <option value="abyss">🔮 Eldritch Abyss (Void)</option>
                </select>

                <div style="display:flex; align-items:center; gap:4px;" title="Shroud Opacity / Density">
                    <span style="font-size:10px; color:var(--text-muted);">Density</span>
                    <input type="range" id="vtt-shroud-density-slider" class="kokonut-slider" min="15" max="100" step="5" value="72" style="width:65px;">
                </div>

                <div style="display:flex; align-items:center; gap:4px;" title="Global Dynamic Light Radius Scale (Right-click tokens to enable light)">
                    <span style="font-size:10px; color:#fbbf24;">🔦 Scale</span>
                    <input type="range" id="vtt-torch-radius-slider" class="kokonut-slider" min="100" max="550" step="10" value="220" style="width:65px;">
                </div>
            `;
            rpgView.appendChild(bar);

            document.getElementById('vtt-weather-select')?.addEventListener('change', (e) => {
                window.vttWeatherState = e.target.value;
                window.broadcastVttFx();
            });

            document.getElementById('vtt-shroud-select')?.addEventListener('change', (e) => {
                window.vttShroudMode = e.target.value;
                window.vttFogEnabled = window.vttShroudMode !== 'none';
                window.broadcastVttFx();
            });

            document.getElementById('vtt-shroud-density-slider')?.addEventListener('input', (e) => {
                window.vttShroudDensity = (parseInt(e.target.value, 10) || 72) / 100;
                window.broadcastVttFx();
            });

            document.getElementById('vtt-torch-radius-slider')?.addEventListener('input', (e) => {
                window.vttTorchRadius = parseInt(e.target.value, 10) || 220;
                window.broadcastVttFx();
            });
        }

        const origSetMapBg = window.setMapBackground;
        if (typeof origSetMapBg === 'function' && !window._videoMapWrapped) {
            window._videoMapWrapped = true;
            window.setMapBackground = function(src, w, h) {
                const isVideo = typeof src === 'string' && (src.startsWith('data:video/') || /\.(webm|mp4)(\?|$)/i.test(src));
                let vidEl = document.getElementById('vtt-video-map-bg');
                if (isVideo) {
                    const mapLayer = document.getElementById('vtt-map-layer') || document.getElementById('token-layer')?.parentElement;
                    if (mapLayer) {
                        if (!vidEl) {
                            vidEl = document.createElement('video');
                            vidEl.id = 'vtt-video-map-bg';
                            vidEl.autoplay = true;
                            vidEl.loop = true;
                            vidEl.muted = true;
                            vidEl.playsInline = true;
                            vidEl.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; object-fit:cover; pointer-events:none; z-index:1;';
                            mapLayer.insertBefore(vidEl, mapLayer.firstChild);
                        }
                        vidEl.src = src;
                        vidEl.style.display = 'block';
                        vidEl.play().catch(() => {});
                    }
                    return;
                } else if (vidEl) {
                    vidEl.pause();
                    vidEl.style.display = 'none';
                }
                return origSetMapBg.apply(this, arguments);
            };
        }
    });
})();

// ==========================================
// 6. PHASE 5: IN-GAME CLICK-THROUGH HUD OVERLAY & AUTO-UPDATE CHECKER
// ==========================================
(function initPhase5OverlayAndUpdater() {
    if (!window.__TAURI__ || !window.__TAURI__.core) return;
    const { invoke } = window.__TAURI__.core;
    const { listen } = window.__TAURI__.event || {};

    window._hudOverlayActive = false;
    if (typeof listen === 'function') {
        listen('overlay-toggled', (ev) => {
            window._hudOverlayActive = !!ev.payload;
        });
    }

    setInterval(() => {
        if (!window._hudOverlayActive) return;
        const now = performance.now();
        const myName = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'You';
        const mySpeaking = window.inVoiceCall && !window.isMuted && now < (window._myLocalVoiceUntil || 0);

        const users = [];
        if (window.inVoiceCall) {
            users.push({
                name: myName,
                avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : './Banaya.png',
                speaking: mySpeaking,
                muted: !!window.isMuted
            });
        }

        Object.keys(window.peerNames || {}).forEach(uid => {
            if (window.peerInCall && window.peerInCall[uid]) {
                users.push({
                    name: window.peerNames[uid] || 'Guest',
                    avatar: window.peerAvatars?.[uid] || './Banaya.png',
                    speaking: now < (window._peerSpeakingUntil?.[uid] || 0),
                    muted: false
                });
            }
        });

        invoke('broadcast_to_overlay', {
            eventName: 'hud-state-update',
            payload: { users }
        }).catch(() => {});
    }, 500);

    window.socket?.addEventListener('message', (ev) => {
        if (!window._hudOverlayActive) return;
        try {
            const data = JSON.parse(ev.data);
            if (data.action === 'dice_chat_message' && data.text) {
                invoke('broadcast_to_overlay', {
                    eventName: 'hud-dice-toast',
                    payload: { username: data.username || 'Player', text: data.text }
                }).catch(() => {});
            }
        } catch (e) {}
    });

    const mountHudControls = () => {
        const exportBtn = document.getElementById('vault-export-btn');
        if (exportBtn && !document.getElementById('toggle-hud-overlay-btn')) {
            const hudRow = document.createElement('div');
            hudRow.style.cssText = 'display:flex; gap:6px; margin-top:4px;';
            hudRow.innerHTML = `
                <button type="button" id="toggle-hud-overlay-btn" class="secondary-btn kokonut-btn" style="flex:1; padding:6px; font-size:11px;">🎮 Toggle In-Game HUD (Alt+Shift+O)</button>
                <button type="button" id="check-update-btn" class="outline-btn kokonut-btn" style="padding:6px 10px; font-size:11px;" title="Check GitHub Releases for Updates">🔄 v2.0.1</button>
            `;
            exportBtn.parentElement.parentElement.appendChild(hudRow);

            document.getElementById('toggle-hud-overlay-btn')?.addEventListener('click', async () => {
                try {
                    window._hudOverlayActive = await invoke('toggle_in_game_overlay');
                } catch (e) {}
            });

            document.getElementById('check-update-btn')?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.textContent = '⏳...';
                try {
                    const info = await invoke('check_github_update', { repo: 'Aeryn-Mintz/conflict' });
                    if (info && info.update_available) {
                        btn.textContent = `⬆️ v${info.latest_version}!`;
                        if (info.release_url) window.open(info.release_url, '_blank');
                    } else {
                        btn.textContent = '✓ Up to Date';
                        setTimeout(() => { btn.textContent = '🔄 v2.0.1'; }, 3000);
                    }
                } catch (err) {
                    btn.textContent = '✓ v2.0.1';
                }
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(mountHudControls, 400));
    } else {
        setTimeout(mountHudControls, 400);
    }
})();