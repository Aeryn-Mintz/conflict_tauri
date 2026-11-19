// ==========================================
// COMPLETE INTERNATIONALIZATION & FLAG ENGINE (www/js/lang.js)
// English (US), Português (BR) & Español + Windows SVG Flags + Live DOM Synchronizer
// ==========================================

window.LANG_SVG_FLAGS = {
    en: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30" width="20" height="12" style="border-radius:2px; vertical-align:middle;"><rect width="60" height="30" fill="#b22234"/><path d="M0,3.46h60M0,10.38h60M0,17.3h60M0,24.23h60" stroke="#fff" stroke-width="2.3"/><rect width="24" height="16.15" fill="#3c3b6e"/></svg>`,
    pt: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 42" width="20" height="14" style="border-radius:2px; vertical-align:middle;"><rect width="60" height="42" fill="#009b3a"/><polygon points="30,4 55,21 30,38 5,21" fill="#fedf00"/><circle cx="30" cy="21" r="8.5" fill="#002776"/></svg>`,
    es: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40" width="20" height="13" style="border-radius:2px; vertical-align:middle;"><rect width="60" height="40" fill="#aa151b"/><rect y="10" width="60" height="20" fill="#f1bf00"/></svg>`
};

window.TRANSLATIONS = {
    en: {
        langLabel: "🇺🇸 English (US)",
        activeNetworkTitle: "Active Network",
        inviteLabel: "Invite:",
        copyBtn: "📋 Copy",
        copiedMsg: "✓ Copied",
        connectedUsers: "👥 Network Members",
        inCallBadge: "🎙️ In Call",
        lanOnlyBadge: "🎮 LAN Active",
        youLabel: "You",
        lobbyActivePrefix: "🎙️ In Voice Channel",
        lobbyEmptyMsg: "🔇 Voice Channel is empty. Click <strong>Join Call</strong> anytime to talk!",
        tabMain: "🎬 Main Stage",
        tabRpg: "🗺️ RPG Tabletop",
        tabSheet: "🛡️ Character Vault",
        tabDm: "👑 DM Screen",
        joinCall: "🎙️ Join Call",
        leaveCall: "📴 Leave Call",
        mute: "🔇 Mute",
        unmute: "🔈 Unmute",
        camera: "📷 Camera",
        stopCam: "📷 Stop Cam",
        shareScreen: "💻 Share Screen",
        stopShare: "💻 Stop Share",
        settingsBtn: "⚙️ User Settings",
        leaveRoomBtn: "🚪 Switch / Leave Network",
        chatTitle: "💬 Party Chat & Dice Log",
        chatPlaceholder: "Type a message or /r 1d20+5...",
        sendBtn: "Send",
        jukeboxTitle: "🎶 Bard's Jukebox (Synced Media)",
        ytPlaceholder: "Paste YouTube URL...",
        playNowBtn: "▶️ Play",
        queueBtn: "📜 Queue",
        soundboardTitle: "🎵 Tavern Soundboard",
        addSoundBtn: "+ Add Sound (Max 5s)",
        diceTrayTitle: "🎲 Dice Tray",
        initiativeTitle: "⚔️ Combat Order",
        combatBtn: "⚔️ Combat",
        claimDmBtn: "👑 Claim DM",
        releaseDmBtn: "👑 Release DM",
        assetsBtn: "🎒 Assets",
        scenesBtn: "📁 Scenes",
        setMapBtn: "🗺️ Set Map",
        lastMapBtn: "↺ Last Map",
        uploadTokenBtn: "+ Upload Token",
        // Phase 4 VTT Weather & Multi-Mode Vision Shrouds
        atmosphereLabel: "🌦️ Weather:",
        weatherClear: "☀️ Clear Skies",
        weatherRain: "🌧️ Storm Rain",
        weatherSnow: "❄️ Blizzard Snow",
        weatherEmbers: "🔥 Hellfire Embers",
        weatherFog: "🌫️ Rolling Swamp Mist",
        weatherBloodmoon: "🩸 Blood Moon Tint",
        shroudLabel: "👁️ Vision Shroud:",
        shroudNone: "👁️ Clear Vision (None)",
        shroudMist: "🌫️ Soft Drifting Mist (Fog)",
        shroudDarkness: "🌑 Pitch Dungeon Darkness",
        shroudTwilight: "🌙 Magical Twilight (Gloom)",
        shroudSmoke: "💨 Choking Ash & Smoke",
        shroudAbyss: "🔮 Eldritch Abyss (Void)",
        densityLabel: "Density",
        lightScaleLabel: "🔦 Scale",
        dynamicLightOff: "🌑 Fog of War & Light: OFF",
        dynamicLightOn: "🌫️ Fog of War & Light: ON",
        // Multi-Token & NPC Horde Spawner
        spawnQtyLabel: "👯 Spawn Qty:",
        formLine: "📏 Horizontal Line",
        formColumn: "📐 Vertical Column",
        formGrid: "🎛️ Tactical Grid",
        formCircle: "⭕ Surround Circle",
        formLineShort: "📏 Line",
        formColumnShort: "📐 Column",
        formGridShort: "🎛️ Grid",
        formCircleShort: "⭕ Circle",
        pickPosCheckbox: "🎯 Click on map to choose where tokens spawn",
        spawnNowBtn: "⚡ Spawn Now",
        pickSpotBtn: "🎯 Pick Spot",
        // Settings & Studio UI
        saveSettingsBtn: "💾 Save & Apply",
        resetThemeBtn: "Reset Default",
        resetLayoutBtn: "📐 Reset Window Positions",
        refreshDevicesBtn: "🔄 Refresh Devices"
    },
    pt: {
        langLabel: "🇧🇷 Português (BR)",
        activeNetworkTitle: "Rede Ativa",
        inviteLabel: "Convite:",
        copyBtn: "📋 Copiar",
        copiedMsg: "✓ Copiado",
        connectedUsers: "👥 Membros da Rede",
        inCallBadge: "🎙️ Na Call",
        lanOnlyBadge: "🎮 LAN Ativa",
        youLabel: "Você",
        lobbyActivePrefix: "🎙️ No Canal de Voz",
        lobbyEmptyMsg: "🔇 Canal de voz vazio. Clique em <strong>Entrar na Call</strong> para falar!",
        tabMain: "🎬 Palco Principal",
        tabRpg: "🗺️ Mesa RPG",
        tabSheet: "🛡️ Cofre de Fichas",
        tabDm: "👑 Escudo do Mestre",
        joinCall: "🎙️ Entrar na Call",
        leaveCall: "📴 Sair da Call",
        mute: "🔇 Mutar",
        unmute: "🔈 Desmutar",
        camera: "📷 Câmera",
        stopCam: "📷 Parar Câm",
        shareScreen: "💻 Compartilhar Tela",
        stopShare: "💻 Parar Tela",
        settingsBtn: "⚙️ Configurações",
        leaveRoomBtn: "🚪 Trocar / Sair da Rede",
        chatTitle: "💬 Chat do Grupo & Rolagens",
        chatPlaceholder: "Digite uma mensagem ou /r 1d20+5...",
        sendBtn: "Enviar",
        jukeboxTitle: "🎶 Jukebox do Bardo (Mídia Sincronizada)",
        ytPlaceholder: "Cole o link do YouTube...",
        playNowBtn: "▶️ Tocar",
        queueBtn: "📜 Fila",
        soundboardTitle: "🎵 Efeitos da Taverna",
        addSoundBtn: "+ Adicionar Som (Máx 5s)",
        diceTrayTitle: "🎲 Bandeja de Dados",
        initiativeTitle: "⚔️ Ordem de Combate",
        combatBtn: "⚔️ Combate",
        claimDmBtn: "👑 Assumir Mestre",
        releaseDmBtn: "👑 Liberar Mestre",
        assetsBtn: "🎒 Tokens",
        scenesBtn: "📁 Cenas",
        setMapBtn: "🗺️ Definir Mapa",
        lastMapBtn: "↺ Último Mapa",
        uploadTokenBtn: "+ Enviar Token",
        // Phase 4 VTT Weather & Multi-Mode Vision Shrouds
        atmosphereLabel: "🌦️ Clima:",
        weatherClear: "☀️ Céu Limpo",
        weatherRain: "🌧️ Chuva de Tempestade",
        weatherSnow: "❄️ Nevasca",
        weatherEmbers: "🔥 Brasas do Inferno",
        weatherFog: "🌫️ Névoa do Pântano",
        weatherBloodmoon: "🩸 Lua de Sangue",
        shroudLabel: "👁️ Véu de Visão:",
        shroudNone: "👁️ Visão Limpa (Nenhum)",
        shroudMist: "🌫️ Névoa Suave (Neblina)",
        shroudDarkness: "🌑 Escuridão de Masmorra",
        shroudTwilight: "🌙 Crepúsculo Mágico (Penumbra)",
        shroudSmoke: "💨 Cinzas e Fumaça Densa",
        shroudAbyss: "🔮 Abismo Arcano (Vazio)",
        densityLabel: "Densidade",
        lightScaleLabel: "🔦 Luz",
        dynamicLightOff: "🌑 Névoa e Luz Dinâmica: OFF",
        dynamicLightOn: "🌫️ Névoa e Luz Dinâmica: ON",
        // Multi-Token & NPC Horde Spawner
        spawnQtyLabel: "👯 Qtd. Invocar:",
        formLine: "📏 Linha Horizontal",
        formColumn: "📐 Coluna Vertical",
        formGrid: "🎛️ Grade Tática",
        formCircle: "⭕ Círculo de Cerco",
        formLineShort: "📏 Linha",
        formColumnShort: "📐 Coluna",
        formGridShort: "🎛️ Grade",
        formCircleShort: "⭕ Círculo",
        pickPosCheckbox: "🎯 Clicar no mapa para escolher onde invocar",
        spawnNowBtn: "⚡ Invocar Agora",
        pickSpotBtn: "🎯 Escolher Local",
        // Settings & Studio UI
        saveSettingsBtn: "💾 Salvar e Aplicar",
        resetThemeBtn: "Restaurar Padrão",
        resetLayoutBtn: "📐 Resetar Posição das Janelas",
        refreshDevicesBtn: "🔄 Atualizar Dispositivos"
    },
    es: {
        langLabel: "🇪🇸 Español",
        activeNetworkTitle: "Red Activa",
        inviteLabel: "Invitar:",
        copyBtn: "📋 Copiar",
        copiedMsg: "✓ Copiado",
        connectedUsers: "👥 Miembros de la Red",
        inCallBadge: "🎙️ En Llamada",
        lanOnlyBadge: "🎮 LAN Activa",
        youLabel: "Tú",
        lobbyActivePrefix: "🎙️ En Canal de Voz",
        lobbyEmptyMsg: "🔇 El canal de voz está vacío. ¡Haz clic en <strong>Unirse a Llamada</strong>!",
        tabMain: "🎬 Escenario Principal",
        tabRpg: "🗺️ Mesa RPG",
        tabSheet: "🛡️ Bóveda de Fichas",
        tabDm: "👑 Pantalla del DM",
        joinCall: "🎙️ Unirse a Llamada",
        leaveCall: "📴 Salir de Llamada",
        mute: "🔇 Silenciar",
        unmute: "🔈 Activar Mic",
        camera: "📷 Cámara",
        stopCam: "📷 Detener Cám",
        shareScreen: "💻 Compartir Pantalla",
        stopShare: "💻 Detener Pantalla",
        settingsBtn: "⚙️ Ajustes de Usuario",
        leaveRoomBtn: "🚪 Cambiar / Salir de Red",
        chatTitle: "💬 Chat del Grupo y Dados",
        chatPlaceholder: "Escribe un mensaje o /r 1d20+5...",
        sendBtn: "Enviar",
        jukeboxTitle: "🎶 Gramola del Bardo (Media Sincronizada)",
        ytPlaceholder: "Pega enlace de YouTube...",
        playNowBtn: "▶️ Reproducir",
        queueBtn: "📜 Cola",
        soundboardTitle: "🎵 Efectos de Taberna",
        addSoundBtn: "+ Añadir Sonido (Máx 5s)",
        diceTrayTitle: "🎲 Bandeja de Dados",
        initiativeTitle: "⚔️ Orden de Combate",
        combatBtn: "⚔️ Combate",
        claimDmBtn: "👑 Reclamar DM",
        releaseDmBtn: "👑 Liberar DM",
        assetsBtn: "🎒 Activos",
        scenesBtn: "📁 Escenas",
        setMapBtn: "🗺️ Fondo de Mapa",
        lastMapBtn: "↺ Último Mapa",
        uploadTokenBtn: "+ Subir Token",
        // Phase 4 VTT Weather & Multi-Mode Vision Shrouds
        atmosphereLabel: "🌦️ Clima:",
        weatherClear: "☀️ Cielo Despejado",
        weatherRain: "🌧️ Lluvia de Tormenta",
        weatherSnow: "❄️ Ventisca de Nieve",
        weatherEmbers: "🔥 Brasas Infernales",
        weatherFog: "🌫️ Niebla del Pantano",
        weatherBloodmoon: "🩸 Luna de Sangre",
        shroudLabel: "👁️ Velo de Visión:",
        shroudNone: "👁️ Visión Clara (Ninguno)",
        shroudMist: "🌫️ Niebla Suave Flotante",
        shroudDarkness: "🌑 Oscuridad de Mazmorra",
        shroudTwilight: "🌙 Crepúsculo Mágico (Penumbra)",
        shroudSmoke: "💨 Ceniza y Humo Denso",
        shroudAbyss: "🔮 Abismo Arcano (Vacío)",
        densityLabel: "Densidad",
        lightScaleLabel: "🔦 Luz",
        dynamicLightOff: "🌑 Niebla y Luz Dinámica: OFF",
        dynamicLightOn: "🌫️ Niebla y Luz Dinámica: ON",
        // Multi-Token & NPC Horde Spawner
        spawnQtyLabel: "👯 Cant. Invocar:",
        formLine: "📏 Línea Horizontal",
        formColumn: "📐 Columna Vertical",
        formGrid: "🎛️ Cuadrícula Táctica",
        formCircle: "⭕ CírculoEnvolvente",
        formLineShort: "📏 Línea",
        formColumnShort: "📐 Columna",
        formGridShort: "🎛️ Cuadrícula",
        formCircleShort: "⭕ Círculo",
        pickPosCheckbox: "🎯 Clic en el mapa para elegir dónde generar",
        spawnNowBtn: "⚡ Generar Ahora",
        pickSpotBtn: "🎯 Elegir Punto",
        // Settings & Studio UI
        saveSettingsBtn: "💾 Guardar y Aplicar",
        resetThemeBtn: "Restablecer Tema",
        resetLayoutBtn: "📐 Restablecer Posiciones",
        refreshDevicesBtn: "🔄 Actualizar Dispositivos"
    }
};

window.normalizeLangCode = function(raw) {
    const clean = String(raw || 'en').toLowerCase().trim();
    if (clean.startsWith('pt')) return 'pt';
    if (clean.startsWith('es')) return 'es';
    return 'en';
};

window.getCurrentTranslations = function() {
    const code = window.normalizeLangCode(localStorage.getItem('appLanguage'));
    return window.TRANSLATIONS[code] || window.TRANSLATIONS.en;
};

window.populateLanguageDropdownWithFlags = function() {
    const sel = document.getElementById('language-select');
    if (!sel) return;

    const currentLang = window.normalizeLangCode(localStorage.getItem('appLanguage'));
    sel.innerHTML = '';

    Object.entries(window.TRANSLATIONS).forEach(([code, dict]) => {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = dict.langLabel;
        if (code === currentLang) opt.selected = true;
        sel.appendChild(opt);
    });

    let flagBadge = document.getElementById('lang-svg-flag-badge');
    if (!flagBadge && sel.parentElement) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex; align-items:center; gap:8px; width:100%;';
        sel.parentElement.insertBefore(wrap, sel);

        flagBadge = document.createElement('span');
        flagBadge.id = 'lang-svg-flag-badge';
        flagBadge.style.cssText = 'display:inline-flex; align-items:center; justify-content:center; padding:6px 8px; border-radius:6px; background:rgba(0,0,0,0.45); border:1px solid var(--border-color); flex-shrink:0;';
        wrap.appendChild(flagBadge);
        wrap.appendChild(sel);
        sel.style.flex = '1';
    }

    if (flagBadge) {
        flagBadge.innerHTML = window.LANG_SVG_FLAGS[currentLang] || window.LANG_SVG_FLAGS.en;
    }

    if (!sel._flagListenerBound) {
        sel._flagListenerBound = true;
        sel.addEventListener('change', (e) => {
            const newLang = window.normalizeLangCode(e.target.value);
            if (flagBadge) {
                flagBadge.innerHTML = window.LANG_SVG_FLAGS[newLang] || window.LANG_SVG_FLAGS.en;
            }
            window.applyLang(newLang);
        });
    }
};

window.applyLang = function(langCode) {
    const code = window.normalizeLangCode(langCode);
    localStorage.setItem('appLanguage', code);
    const t = window.TRANSLATIONS[code];

    const flagBadge = document.getElementById('lang-svg-flag-badge');
    if (flagBadge) {
        flagBadge.innerHTML = window.LANG_SVG_FLAGS[code] || window.LANG_SVG_FLAGS.en;
    }

    const sel = document.getElementById('language-select');
    if (sel && sel.value !== code) sel.value = code;

    // 1. Navigation Tabs
    const tabMain = document.querySelector('.tab-btn[data-tab="main"]');
    const tabRpg = document.querySelector('.tab-btn[data-tab="rpg"]');
    const tabSheet = document.querySelector('.tab-btn[data-tab="sheets"]') || document.querySelector('.tab-btn[data-tab="sheet"]');
    const tabDm = document.getElementById('tab-dm-btn');
    if (tabMain) tabMain.textContent = t.tabMain;
    if (tabRpg) tabRpg.textContent = t.tabRpg;
    if (tabSheet) tabSheet.textContent = t.tabSheet;
    if (tabDm) tabDm.textContent = t.tabDm;

    // 2. Action Row, Sidebar & Settings Buttons
    const joinBtn = document.getElementById('join-voice-btn');
    if (joinBtn) joinBtn.textContent = window.inVoiceCall ? t.leaveCall : t.joinCall;

    const muteBtn = document.getElementById('mute-mic-btn');
    if (muteBtn) muteBtn.textContent = window.isMuted ? t.unmute : t.mute;

    const camBtn = document.getElementById('toggle-cam-btn');
    if (camBtn) camBtn.textContent = window.localCamStream ? t.stopCam : t.camera;

    const shareBtn = document.getElementById('share-screen-btn');
    if (shareBtn) shareBtn.textContent = window.localScreenStream ? t.stopShare : t.shareScreen;

    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn && settingsBtn.textContent.trim().length > 2) settingsBtn.textContent = t.settingsBtn;

    const leaveBtn = document.getElementById('leave-room-btn');
    if (leaveBtn && leaveBtn.textContent.trim().length > 2) leaveBtn.textContent = t.leaveRoomBtn;

    const addSoundBtn = document.getElementById('add-sound-btn');
    if (addSoundBtn) addSoundBtn.textContent = t.addSoundBtn;

    const saveThemeBtn = document.getElementById('save-theme-btn');
    if (saveThemeBtn) saveThemeBtn.textContent = t.saveSettingsBtn;

    const resetThemeBtn = document.getElementById('reset-theme-btn');
    if (resetThemeBtn) resetThemeBtn.textContent = t.resetThemeBtn;

    const resetLayoutBtn = document.getElementById('reset-layout-btn');
    if (resetLayoutBtn) resetLayoutBtn.textContent = t.resetLayoutBtn;

    const refreshDevBtn = document.getElementById('refresh-devices-btn');
    if (refreshDevBtn) refreshDevBtn.textContent = t.refreshDevicesBtn;

    // 3. Chat, Jukebox & Tabletop Toolbar
    const chatHeader = document.querySelector('#drag-chat .drag-handle h3');
    if (chatHeader) chatHeader.textContent = t.chatTitle;

    const chatInput = document.getElementById('chat-input');
    if (chatInput) chatInput.placeholder = t.chatPlaceholder;

    const sendBtn = document.getElementById('chat-send-btn') || document.getElementById('send-btn');
    if (sendBtn) sendBtn.textContent = t.sendBtn;

    const mediaHeader = document.querySelector('#drag-media .drag-handle h3');
    if (mediaHeader) mediaHeader.textContent = t.jukeboxTitle;

    const ytInput = document.getElementById('yt-url-input');
    if (ytInput) ytInput.placeholder = t.ytPlaceholder;

    const ytPlayBtn = document.getElementById('yt-play-btn');
    if (ytPlayBtn) ytPlayBtn.textContent = t.playNowBtn;

    const toggleQueueBtn = document.getElementById('toggle-queue-btn');
    if (toggleQueueBtn) toggleQueueBtn.textContent = t.queueBtn;

    const dmBtn = document.getElementById('claim-dm-btn');
    if (dmBtn && !dmBtn.disabled) {
        dmBtn.textContent = window.isDM ? t.releaseDmBtn : t.claimDmBtn;
    }

    const assetsBtn = document.getElementById('toggle-tokens-btn');
    if (assetsBtn) assetsBtn.textContent = t.assetsBtn;

    const scenesBtn = document.getElementById('scenes-manager-btn');
    if (scenesBtn) scenesBtn.textContent = t.scenesBtn;

    const mapUploadBtn = document.getElementById('map-upload-btn');
    if (mapUploadBtn) mapUploadBtn.textContent = t.setMapBtn;

    const restoreMapBtn = document.getElementById('restore-map-btn');
    if (restoreMapBtn) restoreMapBtn.textContent = t.lastMapBtn;

    const addTokenBtn = document.getElementById('add-token-btn');
    if (addTokenBtn) addTokenBtn.textContent = t.uploadTokenBtn;

    // 4. Phase 4 VTT Weather & Multi-Mode Vision Shroud Toolbar
    const vttToolbar = document.getElementById('vtt-phase4-toolbar');
    if (vttToolbar) {
        const spans = vttToolbar.querySelectorAll('span');
        if (spans[0]) spans[0].textContent = t.atmosphereLabel;
        if (spans[1]) spans[1].textContent = t.shroudLabel;
        if (spans[2]) spans[2].textContent = t.densityLabel;
        if (spans[3]) spans[3].textContent = t.lightScaleLabel;

        const wSel = document.getElementById('vtt-weather-select');
        if (wSel) {
            Array.from(wSel.options).forEach(opt => {
                if (opt.value === 'none') opt.text = t.weatherClear;
                else if (opt.value === 'rain') opt.text = t.weatherRain;
                else if (opt.value === 'snow') opt.text = t.weatherSnow;
                else if (opt.value === 'embers') opt.text = t.weatherEmbers;
                else if (opt.value === 'fog') opt.text = t.weatherFog;
                else if (opt.value === 'bloodmoon') opt.text = t.weatherBloodmoon;
            });
        }

        const sSel = document.getElementById('vtt-shroud-select');
        if (sSel) {
            Array.from(sSel.options).forEach(opt => {
                if (opt.value === 'none') opt.text = t.shroudNone;
                else if (opt.value === 'mist') opt.text = t.shroudMist;
                else if (opt.value === 'darkness') opt.text = t.shroudDarkness;
                else if (opt.value === 'twilight') opt.text = t.shroudTwilight;
                else if (opt.value === 'smoke') opt.text = t.shroudSmoke;
                else if (opt.value === 'abyss') opt.text = t.shroudAbyss;
            });
        }

        const fogBtn = document.getElementById('vtt-fog-toggle-btn');
        if (fogBtn) fogBtn.textContent = window.vttFogEnabled ? t.dynamicLightOn : t.dynamicLightOff;
    }

    // 5. Multi-Token Spawner Controls (Token Vault & DM Bestiary Cards)
    const vaultSpawnBar = document.getElementById('vault-spawn-settings-bar');
    if (vaultSpawnBar) {
        const qtySpan = vaultSpawnBar.querySelector('span');
        if (qtySpan) qtySpan.textContent = t.spawnQtyLabel;

        const formSel = document.getElementById('vault-spawn-formation');
        if (formSel) {
            Array.from(formSel.options).forEach(opt => {
                if (opt.value === 'line') opt.text = t.formLine;
                else if (opt.value === 'column') opt.text = t.formColumn;
                else if (opt.value === 'grid') opt.text = t.formGrid;
                else if (opt.value === 'circle') opt.text = t.formCircle;
            });
        }

        const pickCheckbox = document.getElementById('vault-spawn-pick-pos');
        if (pickCheckbox && pickCheckbox.parentElement) {
            pickCheckbox.parentElement.innerHTML = `<input type="checkbox" id="vault-spawn-pick-pos" style="accent-color:var(--accent-main);" ${pickCheckbox.checked ? 'checked' : ''}> ${t.pickPosCheckbox}`;
        }
    }

    document.querySelectorAll('.npc-spawn-form').forEach(sel => {
        Array.from(sel.options).forEach(opt => {
            if (opt.value === 'line') opt.text = t.formLineShort;
            else if (opt.value === 'column') opt.text = t.formColumnShort;
            else if (opt.value === 'grid') opt.text = t.formGridShort;
            else if (opt.value === 'circle') opt.text = t.formCircleShort;
        });
    });

    document.querySelectorAll('button[onclick*="spawnNpc"]').forEach(btn => {
        const rawClick = btn.getAttribute('onclick') || '';
        if (rawClick.includes('false')) btn.textContent = t.spawnNowBtn;
        else if (rawClick.includes('true')) btn.textContent = t.pickSpotBtn;
    });

    // 6. Support any [data-i18n] attributes in HTML
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key && t[key]) el.textContent = t[key];
    });

    // 7. Refresh Network Switcher & Connected Users list
    const netBox = document.getElementById('network-switcher-box');
    if (netBox) {
        const h4 = netBox.querySelector('h4');
        if (h4) h4.textContent = t.activeNetworkTitle;
    }
    const count = Object.keys(window.peerNames || {}).length + 1;
    const connectedBtn = document.getElementById('connected-users-btn');
    if (connectedBtn) connectedBtn.textContent = `${t.connectedUsers} (${count})`;
    const connectedTitle = document.getElementById('connected-users-title');
    if (connectedTitle) connectedTitle.textContent = `${t.connectedUsers} (${count})`;
    if (window.renderConnectedUsers) window.renderConnectedUsers();
};

document.addEventListener('DOMContentLoaded', () => {
    window.populateLanguageDropdownWithFlags();
    const savedLang = window.normalizeLangCode(localStorage.getItem('appLanguage'));
    setTimeout(() => window.applyLang(savedLang), 150);
});