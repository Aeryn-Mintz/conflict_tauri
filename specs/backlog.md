# Histórias de Usuário e Backlog Priorizado — Conflict

## 1. Histórias de Usuário (Autor: Marcelo Parolim Dias — `@Aeryn-Mintz`)

### H1 — Salas instantâneas na malha híbrida MQTT sem eco de pacotes
**Como** mestre ou jogador de RPG, **quero** criar ou ingressar em uma sala por código único com deduplicação automática de pacotes **para** conectar toda a mesa em menos de 2 segundos sem eventos duplicados no chat ou no mapa.
- **Fluxo principal:** O usuário entra na sala -> `ConflictBrowserMqttSocket` conecta simultaneamente via WebSocket e TCP Rust -> publica `join` -> descarta pacotes duplicados pela assinatura `action:userId:seq` em `recentPacketKeys`.
- **Fluxo alternativo:** Se a conexão TCP porta 1883 estiver bloqueada por firewall local, o cliente opera de forma transparente pela conexão WebSocket WSS na porta 8084.
- **Requisitos ligados:** RF-01, RF-02, RNF-05.

### H2 — Compartilhamento de tela 720p60+ com áudio exclusivo da aplicação e sliders separados
**Como** participante que transmite um jogo ou trilha sonora, **quero** compartilhar minha janela a 60 FPS (mínimo 720p) capturando apenas o áudio daquela aplicação em uma trilha separada da minha voz **para** que meus amigos assistam com fluidez, controlem o volume da stream e da voz separadamente e nunca ouçam a própria voz ecoando.
- **Fluxo principal:** O usuário clica em "Share Screen" e escolhe uma janela -> `av.js` aplica `contentHint = 'motion'` e bitrate de 2 a 6 Mbps -> Rust resolve o PID da janela e captura apenas o áudio daquele processo via WASAPI -> receptores ajustam os sliders `🎙️` e `📺` independentemente.
- **Fluxo alternativo:** Se o usuário escolher compartilhar a tela inteira (monitor) em vez de uma janela de aplicativo, o sistema transmite o vídeo a 60 FPS com o aviso `Screen Only 🔇 • Select a Window for App Audio` e não captura o áudio global do sistema.
- **Requisitos ligados:** RF-03, RF-05, RNF-01, RNF-02.

### H3 — Fichas fiéis multi-sistema e Daggerheart com Pips marcáveis sem Fear na ficha
**Como** jogador de Daggerheart ou D&D 5e, **quero** alternar entre sistemas em 1 clique no Character Vault e marcar visualmente slots de HP, Stress, Armor, Hope, Proficiency e Gold na ficha **para** gerenciar meu personagem fielmente às regras oficiais sem o recurso de Fear do Mestre misturado na minha ficha.
- **Fluxo principal:** O jogador abre o Character Vault -> clica no botão `🗡️ Daggerheart` na barra seletora -> preenche atributos e limiares de dano (Minor/Major/Severe) -> clica nos pips numerados/diamantes para marcar dano, estresse, armadura ou esperança -> o sistema salva automaticamente e sincroniza com o Mestre.
- **Fluxo alternativo:** Ao clicar no botão `↺` ao lado de qualquer trilha de pips, todos os slots marcados daquela trilha são zerados instantaneamente.
- **Requisitos ligados:** RF-06, RNF-03.

### H4 — Rolagem de Dualidade 2d12 (Hope & Fear) e Pool de Fear exclusiva do Mestre
**Como** jogador ou Mestre de Daggerheart, **quero** clicar em qualquer um dos 6 atributos da ficha para rolar 2d12 (Hope & Fear) com cálculo automático de Crítico/Hope/Fear e manter uma barra de 12 diamantes de Fear exclusiva na tela do Mestre **para** automatizar a mecânica central do sistema.
- **Fluxo principal:** O jogador clica em `🎲 Roll 2d12` em um atributo (ex.: Agility +2) -> o sistema rola o dado de Hope e o dado de Fear na bandeja física 2D -> publica no chat a soma e o veredito (`WITH HOPE!`, `WITH FEAR!` ou `CRITICAL SUCCESS!`) -> o Mestre marca o Fear ganho na barra `💀 GM Fear Pool` em sua visão de DM.
- **Fluxo alternativo:** Se os dois dados d12 caírem com faces iguais, o sistema declara `CRITICAL SUCCESS!` (ganha 1 Hope e limpa 1 Stress) mesmo com modificador negativo e dispara efeito sonoro de crítico.
- **Requisitos ligados:** RF-06, RNF-03.

### H5 — Pipeline DSP de microfone sem dropouts e troca a quente de dispositivos
**Como** jogador usando teclado mecânico e múltiplos periféricos de áudio, **quero** que meu microfone filtre cliques de teclado e ruído de fundo sem cortar minha voz e permita trocar de headset ou microfone no meio da chamada **para** manter comunicação limpa sem reiniciar a sala.
- **Fluxo principal:** O usuário entra na chamada -> o áudio passa pela cadeia WebAudio síncrona (`audio_dsp.js`: High-Pass 85Hz, Notch 2850Hz, Low-Pass 7500Hz, Noise Gate com rejeição de fator de crista e Compressor) -> o usuário abre Configurações, vê a barra de nível ao vivo (`#live-mic-level-fill`) e troca o dispositivo -> `av.js` executa `replaceTrack` e `setSinkId` ao vivo.
- **Fluxo alternativo:** Se o dispositivo salvo anteriormente em `localStorage` tiver sido desconectado do computador, o sistema faz fallback transparente para o microfone padrão do sistema operacional.
- **Requisitos ligados:** RF-03, RF-04, RNF-05.

### H6 — Tabuleiro VTT e Map Maker em Grades Quadradas e Hexagonais
**Como** Mestre de RPG, **quero** alternar o tabuleiro VTT e a ferramenta Map Maker entre grades quadradas e hexagonais (Pointy-Top e Flat-Top) com alinhamento magnético (*snap*) e pintura de terreno por célula **para** criar mapas táticos compatíveis com qualquer sistema de RPG.
- **Fluxo principal:** O Mestre seleciona `⬛ Square Grid`, `⬢ Hex Grid (Pointy-Top)` ou `⬣ Hex Grid (Flat-Top)` na barra superior do VTT -> ajusta o tamanho (`32px–140px`) e opacidade -> ativa o `🗺️ Map Maker Painter`, escolhe um terreno (Pedra, Grama, Água, Lava) e pinta as células -> ao arrastar tokens, eles se alinham ao centro exato do quadrado ou hexágono.
- **Fluxo alternativo:** Se o Mestre desmarcar a opção `🧲 Snap` ou escolher `🚫 No Grid Overlay`, os tokens passam a se mover livremente pixel a pixel (modo *gridless*, ideal para medições livres em Daggerheart).
- **Requisitos ligados:** RF-07, RNF-04.

### H7 — Iluminação dinâmica centrada em tokens e Vision Shrouds no VTT
**Como** Mestre, **quero** ativar névoas de visão (*Mist, Pitch Darkness, Twilight, Smoke, Abyss*) e fontes de luz dinâmica centradas nos tokens dos jogadores **para** criar exploração imersiva de masmorras em tempo real.
- **Fluxo principal:** O Mestre seleciona um modo em `👁️ Vision Shroud` e ajusta a densidade -> ativa luz em um token -> o canvas de efeitos recorta suavemente a visão ao redor do centro exato da imagem do token com aura de tocha oscilante e sincroniza `vtt_fx_sync` com a mesa.
- **Fluxo alternativo:** Na visão do próprio Mestre (`window.isDM === true`), a névoa é renderizada com opacidade reduzida (máximo 45%) para que ele enxergue o mapa inteiro enquanto os jogadores veem apenas as áreas iluminadas.
- **Requisitos ligados:** RF-07.

### H8 — Cofre persistente em disco (`.cfl`) e build multiplataforma Desktop/Android
**Como** usuário do Conflict no PC ou celular Android, **quero** exportar e importar todo o cofre da minha campanha em arquivo `.cfl` e instalar o aplicativo via `.exe` (Windows) ou `.apk` (Android) **para** fazer backup seguro das fichas/mapas e jogar em qualquer dispositivo.
- **Fluxo principal:** O interceptador de `localStorage` grava automaticamente cada alteração no cofre em disco do Tauri (`vault_save_item`) -> o usuário clica em `💾 Export Vault (.cfl)` para baixar o pacote JSON ou compila o projeto Android via `npx tauri android build --apk`.
- **Fluxo alternativo:** Se um arquivo `.cfl` corrompido for selecionado na importação, o sistema exibe alerta de validação sem sobrescrever os dados atuais da campanha.
- **Requisitos ligados:** RF-08, RNF-05.

---

## 2. Backlog Priorizado (Product Owner: `@Aeryn-Mintz`)

*(Sem estimativa de horas nesta etapa, conforme Passo 9 do roteiro; estimativas serão realizadas na B02A02.)*

| Ordem | Descrição do Item | Tipo | Sprint 1? |
|---:|---|---|---|
| 1 | Consolidar arquitetura modular em camadas (separando `av.js`, `rpg.js`, `vtt.js`, `core.js` e `audio_engine.rs`), pipeline de CI (Jest + ESLint) e extração de funções puras testáveis em Node.js | Arquitetura | **Sim** |
| 2 | Implementar fichas fiéis no Character Vault (`rpg.js`), seletor de sistema blindado de 1 clique, ficha Daggerheart com Pips marcáveis, Limiares de Dano, rolador 2d12 de Dualidade e remoção de Fear para o `GM Fear Pool` (H3, H4) | História | **Sim** |
| 3 | Implementar motor unificado de Grades Quadradas e Hexagonais (`VttGridEngine`: geometria axial `q, r`, *token snapping* magnético e Map Maker Cell Painter sincronizado) (H6) | História | **Sim** |
| 4 | Isolar trilhas WebRTC de Voz vs. Stream com sliders independentes, vídeo travado em 720p60/1080p60 (`maintain-framerate`, `b=AS:6000`) e captura WASAPI estrita por PID da aplicação sem áudio global do sistema (H2) | História | **Sim** |
| 5 | Produzir e revisar a documentação completa da Entrega Parcial 01 (E1 a E10: `README.md`, `ENTREGAPARCIAL01.md`, `requisitos.md`, `mini-spec.md`, `backlog.md`, `ADR-001`, `arquitetura.md`, `plano-de-teste.md`, `convencao-versionamento.md` e `.github/`) | Documentação | **Sim** |
| 6 | Consolidar malha híbrida MQTT (WebSocket + TCP Rust) com deduplicação de pacotes por assinatura e Virtual LAN `10.66.0.x` (H1) | História | Não |
| 7 | Otimizar cadeia DSP síncrona de microfone (`audio_dsp.js` + `nnnoiseless` De-Clicker), medidor de nível ao vivo e *hot-swap* de dispositivos em chamada (H5) | História | Não |
| 8 | Implementar Vision Shrouds multi-modo, partículas climáticas e iluminação dinâmica centrada em tokens no VTT (H7) | História | Não |
| 9 | Consolidar Cofre em disco (exportação/importação `.cfl`), HUD Overlay in-game e pipeline de build Android APK (`aarch64`) (H8) | História | Não |
| 10 | Elaborar relatório final de auditoria de Code Smells (Sommerville, p. 254), refatorações aplicadas e registro completo de uso de IA (`docs/relatorio-smells.md` e `docs/registro-ia.md`) | Documentação | Não |

### Como saber se as histórias cobrem os requisitos essenciais?
Todas as histórias (`H1` a `H8`) possuem rastreabilidade bidirecional direta com os requisitos funcionais (`RF-01` a `RF-08`) e não funcionais (`RNF-01` a `RNF-05`) especificados em `specs/requisitos.md`. A Sprint 1 prioriza a fundação arquitetural e os três pilares de maior valor e testabilidade imediata do sistema: o motor de fichas fiéis (Daggerheart/multi-sistema), o motor geométrico VTT/Map Maker (quadrado e hexagonal) e a separação estrita de áudio/vídeo a 60 FPS sem eco.

---

## 3. Atualização do Backlog — Sprint 2 (Mudança Surpresa B02E05 em 27/11/2026)

| Ordem | Descrição do Item | Tipo | Estimativa | Sprint 2? |
|---:|---|---|---:|---|
| 11 | **Mudança Surpresa (B02E05):** Analisar impacto (`docs/mudanca-historico.md`, `ADR-002`) e implementar `AuditHistoryService` centralizado (`RF-09` / `RNF-06`) com TDD (`tests/audit_history.test.js`) e modal de consulta | História + Arquitetura | 5h (5 pts) | **Sim (Concluído)** |
