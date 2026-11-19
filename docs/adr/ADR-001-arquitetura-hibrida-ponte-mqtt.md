# ADR-001: Arquitetura em Camadas Desacopladas com Malha Híbrida MQTT/WebRTC e Captura de Áudio Isolada por Processo

- **Status:** Aceito
- **Data:** 2026-11-19
- **Autor:** Marcelo Parolim Dias (`@Aeryn-Mintz`)
- **Requisitos Não Funcionais diretamente atendidos:** `RNF-01` (Fluidez de 60 FPS e resolução mínima 720p no compartilhamento de tela) e `RNF-02` (Isolamento acústico absoluto do processo transmitido com zero eco do sistema), além de `RNF-05` (Portabilidade Node.js sem `node-gyp` e suporte Desktop/Android).

---

## Contexto (Pressupostos e Restrições)
O **Conflict** é uma plataforma integrada de comunicação em tempo real e Virtual Tabletop (VTT) cujo núcleo de domínio e interface é escrito em **Node.js / JavaScript (ES2022+)** e executado sobre o container multiplataforma **Tauri v2** (Windows Desktop e Android Mobile).

Durante a evolução arquitetural do sistema, foram identificadas quatro restrições técnicas decisivas:
1. **Acoplamento entre módulos de Mídia e RPG:** Manter lógica de fichas de RPG dentro do módulo de áudio/vídeo (`av.js`) ou misturar seletores de DOM com regras de cálculo gerava regressões visuais e dificultava testes unitários em Node.js puro.
2. **Eco acústico no compartilhamento de tela no Windows (WebView2):** No Tauri v2, os elementos `<audio>` da chamada de voz são renderizados por processos utilitários `msedgewebview2.exe` separados do PID principal do `conflict.exe`. Quando o sistema tentava capturar o áudio global do desktop (`PID 0`), a voz dos colegas na chamada era recapturada e retransmitida de volta para eles.
3. **Degradação de framerate no Screen Share e starvation em AudioWorklets:** Sem a dica `contentHint = 'motion'`, `degradationPreference = 'maintain-framerate'` e piso de bitrate no SDP (`b=AS:6000`), o encoder WebRTC derrubava o compartilhamento de tela para ~2–5 FPS. Além disso, chamadas IPC assíncronas dentro do loop de um `AudioWorklet` causavam esvaziamento de buffer (*starvation*), silenciando o microfone.
4. **Geometria multi-grade no VTT:** Suportar tanto grades quadradas quanto hexagonais (Pointy-Top e Flat-Top) no VTT e no Map Maker exige funções matemáticas puras (coordenadas axiais/cúbicas `q, r, s`) desacopladas da renderização em Canvas.

## Decisão
Adotar uma combinação de **Arquitetura em Camadas Estritamente Desacopladas** com **Malha Híbrida Cliente-Servidor de Sinalização (MQTT) + Túneis P2P WebRTC Dual-Track**:

1. **Camada de Domínio Modularizada (`www/js/`):**
   - `av.js`: Exclusivamente WebRTC P2P, gerenciamento e *hot-swap* de dispositivos de hardware, sintonia SDP de 60 FPS (`b=AS:6000`) e roteamento separado de trilhas de **Voz (`voice-stream-<uid>`)** vs. **Stream (`screen-audio-<uid>`)** com sliders independentes.
   - `no_changes/audio_dsp.js`: Cadeia de processamento vocal 100% síncrona na thread de áudio (High-Pass 85 Hz, Notch 2850 Hz, Low-Pass 7500 Hz, Noise Gate expansor com rejeição de fator de crista, Compressor e Limiter).
   - `rpg.js`: Exclusivamente o Character Vault (fichas fiéis de Daggerheart, D&D 5e, Call of Cthulhu 7e e Cyberpunk RED), barra seletora instantânea de sistemas, motor de Pips marcáveis (`wireInteractiveSheetPips`), roladores de dados (2d12 Dualidade Hope/Fear, d20, d100) e painel do Mestre com `GM Fear Pool`.
   - `vtt.js` (`VttGridEngine`): Tabuleiro virtual, câmera pan/zoom, iluminação dinâmica por token, Vision Shrouds e motor geométrico + Map Maker Cell Painter para grades quadradas e hexagonais.
2. **Camada de Roteamento e Persistência (`www/js/core.js`):**
   - `ConflictBrowserMqttSocket` operando em malha dupla (WebSocket `wss://broker.emqx.io:8084/mqtt` + TCP Rust na porta `1883`) com filtro de deduplicação por assinatura (`recentPacketKeys`), gerenciamento de temas glassmorphism e ponte com o cofre em disco.
3. **Camada Nativa Isolada por SO (`src-tauri/src/`):**
   - `audio_engine.rs` protegido por `#[cfg(target_os = "windows")]`, realizando resolução automática do `HWND`/título da janela compartilhada para seu `PID` e capturando **estritamente** a árvore de áudio daquela aplicação (`wasapi::AudioClient::new_application_loopback_client(resolved_pid, true)`), recusando qualquer captura global de sistema (`PID 0`).

## Consequências

### Positivas
- **Zero eco na chamada (`RNF-02`):** Como o sistema só captura o PID explícito da janela transmitida e separa `voice-stream` de `screen-audio`, os participantes nunca ouvem a própria voz ecoando e podem controlar o volume do jogo e da voz do amigo separadamente.
- **Stream a 60 FPS reais em 720p/1080p (`RNF-01`):** A combinação de `contentHint = 'motion'`, `maintain-framerate`, `b=AS:6000` e desativação de snapshots `canvas.toDataURL` durante conexões WebRTC ativas garante transmissão fluida.
- **Portabilidade Desktop e Android (`RNF-05`):** O isolamento de `#[cfg(target_os = "windows")]` no Rust e a ausência de pacotes C++ `node-gyp` no Node.js permitem compilar tanto o instalador Windows (`.exe`) quanto o pacote Android (`.apk` ARM64) a partir da mesma base de código.

### Desvantagens dos estilos escolhidos e como são mitigadas
1. **Desvantagem do estilo em Camadas (Sommerville, 2019, p. 157) — Custo de desempenho na comunicação entre camadas e dificuldade de manter separação limpa:** Atravessar a fronteira entre a camada JS (WebView) e a camada nativa Rust via IPC a cada bloco de áudio ou redesenhar múltiplas camadas de Canvas no VTT pode introduzir latência e jitter.
   - **Mitigação:** O pipeline de microfone em `audio_dsp.js` opera de modo 100% síncrono no grafo nativo do WebAudio (sem bloquear ou silenciar esperando retorno assíncrono de IPC); o loopback WASAPI envia blocos consolidados de 40 ms (`1920` frames estéreo @ 48 kHz) apenas quando há sinal acústico acima do piso (`v.abs() > 0.0001`); e o VTT separa os contextos 2D em camadas independentes (`#vtt-mapmaker-canvas`, `#vtt-grid-overlay-canvas` e `#vtt-fx-canvas`).
2. **Desvantagem do estilo Cliente-Servidor com Broker de Sinalização (Sommerville, 2019, p. 161) — Ponto único de falha na sinalização e bloqueio de rede (CGNAT):** Instabilidades no broker MQTT público ou redes com firewall restritivo podem atrasar a negociação WebRTC.
   - **Mitigação:** Conexão MQTT redundante (TCP porta 1883 + WebSocket TLS porta 8084), servidores STUN do Google/Cloudflare combinados com servidores TURN de relay (`openrelay.metered.ca` nas portas 80 e 443 UDP/TCP) e reconexão automática via `ICE Restart`.

## Padrão de Projeto Pretendido (B01A06)
- **Nome:** **Strategy** (aplicado tanto à geometria de grades do VTT/Map Maker quanto aos sistemas de RPG no Character Vault), apoiado por **Observer** no barramento de eventos.
- **Problema:** O Conflict precisa calcular conversões espaciais (`pixelToGridCell` e `gridCellToPixelCenter`) e renderizar células para três geometrias distintas (`square`, `hex-pointy`, `hex-flat`), além de processar fichas e rolagens para quatro sistemas de RPG distintos (`daggerheart`, `dnd`, `coc`, `cyberpunk`). Misturar essas variações em funções monolíticas gera código frágil e difícil de testar.
- **Consequência:** Cada sistema de RPG (`window.RPG_TEMPLATES` e roladores especializados `rollDualityDice`, `rollDndStat`, `rollCoCPercentile`) e cada estratégia geométrica de grade encapsulam seu próprio algoritmo, permitindo validar a matemática axial hexagonal e as regras de Daggerheart/D&D isoladamente via TDD em Node.js.

## Regra de Arquitetura para os Agentes de IA
> **Regra obrigatória:** Arquitetura modular em camadas: `www/js/av.js` cuida exclusivamente de WebRTC, dispositivos e trilhas separadas de voz/stream; `www/js/rpg.js` concentra todas as fichas (`RPG_TEMPLATES`), pips marcáveis e rolagens de dados; `www/js/vtt.js` gerencia o tabuleiro e o motor de grades quadradas/hexagonais; e `www/js/core.js` centraliza o roteamento MQTT/Vault. É estritamente proibido colocar templates de fichas dentro de `av.js`, capturar áudio global do sistema (`PID 0`) no screen share, usar `eval()` ou introduzir dependências Node.js com compilação C++ (`node-gyp`).
