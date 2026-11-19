# Arquitetura do Sistema — Conflict

## Diagrama de Blocos

~~~mermaid
flowchart TB
    subgraph Frontend["Camada de Apresentação e Domínio (Node.js / ES2022+ em www/)"]
        UI["Interface Studio Glassmorphism\n(index.html / app.html / style.css / lang.js)"]

        subgraph Dominio["Módulos de Domínio Estritamente Desacoplados"]
            RPG["Character Vault & Motor RPG (rpg.js)\n• Seletor 1-Clique (Daggerheart, D&D 5e, CoC 7e, Cyberpunk)\n• Pips Marcáveis + Limiares de Dano + GM Fear Pool\n• Roladores 2d12 Dualidade, d20, d100 & Bandeja 2D"]
            VTT["Tabuleiro VTT & Map Maker (vtt.js)\n• VttGridEngine: Grade Quadrada & Hexagonal (Pointy/Flat)\n• Map Maker Cell Painter + Snap Magnético Axial (q,r)\n• Vision Shrouds + Luz Dinâmica Centrada em Tokens"]
            AV["Motor WebRTC Dual-Track (av.js)\n• Voz 48kHz Opus (voice-stream) vs. Stream (screen-audio)\n• Sliders Independentes (Voz 🎙️ / Stream 📺) + Hot-Swap\n• Vídeo 720p60/1080p60 (contentHint: motion, b=AS:6000)"]
            DSP["Pipeline DSP Síncrono (audio_dsp.js)\n• High-Pass 85Hz + Notch Teclado 2850Hz + Low-Pass 7500Hz\n• Noise Gate por Fator de Crista + Compressor/Limiter"]
            CHAT_MEDIA["Chat & Jukebox Sincronizado\n(chat.js / media.js: Fila YouTube + Soundboard)"]
        end

        CORE["Roteador Central, Temas & Vault Client (core.js)\n• ConflictBrowserMqttSocket + Deduplicação recentPacketKeys\n• Sincronização de Estado, Presença e Sliders de Membros"]
    end

    subgraph Backend["Camada Nativa Multiplataforma (Tauri v2 / Rust em src-tauri/)"]
        AUDIO_RS["Motor WASAPI & Neural RNNoise (audio_engine.rs)\n• Resolução Automática HWND/Título -> PID da Janela\n• Loopback Estrito por Aplicação (PID > 0, Zero Áudio Global)\n• Denoiser Neural nnnoiseless + De-Clicker de Transientes"]
        NET_RS["Malha TCP MQTT, Virtual LAN 10.66.0.x & UDP Mesh\n(net_engine.rs / lib.rs)"]
        VAULT_RS["Cofre Persistente em Disco & HUD Overlay\n(Exportação/Importação .cfl + Click-Through Overlay)"]
    end

    subgraph Externos["Infraestrutura Externa & Pares Remotos"]
        MQTT["Broker MQTT Público\n(broker.emqx.io: 1883 TCP / 8084 WSS)"]
        ICE["Servidores STUN / TURN\n(Google/Cloudflare STUN + Metered OpenRelay TURN)"]
        PEERS["Outros Clientes Conflict (Desktop Windows / Android APK)\n(Túnel P2P WebRTC de Voz + Vídeo 60fps + Áudio da App)"]
    end

    UI --> Dominio
    AV --> DSP
    RPG <--> CORE
    VTT <--> CORE
    AV <--> CORE
    CHAT_MEDIA <--> CORE

    AV <-->|"Tauri IPC: start_app_audio_capture\nevent: rust-loopback-audio"| AUDIO_RS
    CORE <-->|"Tauri IPC: start_rust_mqtt / start_virtual_lan"| NET_RS
    CORE <-->|"Tauri IPC: vault_save_item / .cfl"| VAULT_RS

    CORE <-->|"WSS Porta 8084"| MQTT
    NET_RS <-->|"TCP Porta 1883"| MQTT
    AV <-->|"Descoberta ICE / Relay CGNAT"| ICE
    AV <-->|"Trilhas P2P Isoladas:\n1. Voz + 2. Vídeo 60fps + 3. Áudio PID"| PEERS
~~~

## O que o diagrama não diz?

Conforme Sommerville (2019, p. 149–150), um diagrama de blocos explicita a decomposição estrutural dos subsistemas, mas abstrai detalhes dinâmicos e matemáticos essenciais:

1. **Protocolo de metadados de mídia (`mediaMeta`) para separação de trilhas WebRTC:** O diagrama não mostra que o WebRTC nativo remove o `track.label` ao transmitir uma trilha para outro computador. A distinção entre câmera, tela a 60 FPS, voz do microfone e áudio da aplicação transmitida depende do objeto `mediaMeta` (`screenStreamId`, `screenVideoTrackId`, `screenAudioTrackId`, `camStreamId`) injetado nos pacotes `offer`, `answer` e `call_state`.
2. **Geometria axial/cúbica (`q, r, s`) do motor hexagonal:** Não explicita as equações de transformação matricial e arredondamento cúbico (`axialRound` com restrição $q + r + s = 0$) utilizadas em `pixelToGridCell` e `gridCellToPixelCenter` para alinhar tokens e pintar hexágonos Pointy-Top (rotação de $30^\circ$) e Flat-Top ($0^\circ$).
3. **Semântica das regras de Daggerheart vs. D&D 5e:** Não detalha que uma rolagem de Dualidade (`2d12 + Mod`) compara o dado de *Hope* contra o dado de *Fear* (com empate gerando *Critical Success* independente do modificador), nem que o recurso *Fear* é proibido na ficha do jogador e armazenado separadamente em `conflict_gm_fear` no painel do Mestre.
4. **Injeção de parâmetros SDP para destravar 60 FPS:** Não exibe a manipulação de strings SDP em `prioritizeOpusInSdp()`, que injeta `b=AS:6000` sob `m=video` e `stereo=1;maxaveragebitrate=160000;usedtx=0` sob o payload Opus para impedir que o Chromium inicie a transmissão em modo de apresentação estática (~300 kbps / 5 FPS).
5. **Regras de compilação condicional multiplataforma (`#[cfg(target_os = "windows")]`):** Não mostra como as chamadas Win32 (`EnumWindows`, `GetWindowThreadProcessId`, `GetForegroundWindow`) e o cliente WASAPI são omitidos durante a compilação cruzada para `aarch64-linux-android` ao gerar o APK Android.
