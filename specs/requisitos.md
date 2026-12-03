# Especificação de Requisitos — Conflict

## 1. Requisitos Funcionais (RF)

### RF-01 — Criação, ingresso e descoberta de salas na malha híbrida MQTT
- **Descrição:** O usuário deve poder criar ou ingressar em redes/salas usando código alfanumérico, sincronizando estado em tempo real via malha híbrida MQTT (`ConflictBrowserMqttSocket` em WebSockets `wss://broker.emqx.io:8084/mqtt` + cliente TCP Rust na porta `1883`) e Virtual LAN (`10.66.0.x`).
- **Critério de aceitação:** Ao ingressar em uma sala com código válido, o cliente publica o pacote `join`, sincroniza a lista de membros conectados (`#connected-users-list`) e exibe o IP virtual da sessão sem bloqueio de tela.

### RF-02 — Deduplicação de pacotes e cancelamento de eco por assinatura única
- **Descrição:** O roteador de rede (`core.js`) deve gerar uma assinatura única por pacote (`action:userId:seq` ou `ts`) em `recentPacketKeys` (TTL de 6.000 ms) e descartar pacotes duplicados ou originados pelo próprio `window.myId`.
- **Critério de aceitação:** Ao enviar uma mensagem de chat, rolagem de dados ou sincronização de mapa através dos dois transportes simultâneos (WebSocket MQTT e TCP MQTT), cada cliente remoto processa e exibe o evento exatamente uma única vez.

### RF-03 — Chamada de voz P2P com seleção/troca ao vivo de dispositivos e controles independentes de volume
- **Descrição:** Os usuários devem estabelecer chamadas de voz P2P em 48 kHz Opus (`av.js`), podendo selecionar e trocar a quente (*hot-swap*) microfone, dispositivo de saída (`setSinkId`) e câmera durante a chamada, além de ajustar o volume de **Voz (`🎙️`)** e o volume da **Stream (`📺`)** de cada participante em sliders independentes.
- **Critério de aceitação:** Ao trocar o microfone ou fone nas configurações com uma chamada ativa, o fluxo é substituído via `RTCRtpSender.replaceTrack()` e `setSinkId()` sem derrubar a conexão; mover o slider `🎙️` altera apenas `audio.voice-stream-<uid>`, enquanto o slider `📺` altera apenas `audio.screen-audio-<uid>`.

### RF-04 — Pipeline DSP de microfone e supressão de ruído neural (Krisp-Grade)
- **Descrição:** O áudio capturado do microfone deve passar por uma cadeia DSP síncrona em hardware (`audio_dsp.js`: High-Pass 85 Hz, Notch de teclado mecânico em 2850 Hz, Low-Pass 7500 Hz, EQ vocal, Noise Gate expansor suave com rejeição de fator de crista, Compressor e Brickwall Limiter) integrada ao denoiser neural RNNoise (`nnnoiseless` no backend) e medidor visual de nível de microfone ao vivo.
- **Critério de aceitação:** Ruídos impulsivos de teclado mecânico (fator de crista > 5.2) e ruídos estacionários abaixo do limiar configurado não abrem o gate nem disparam o anel verde de fala (`is-speaking-glow`), mantendo a voz humana contínua sem cortes ou engasgos de IPC.

### RF-05 — Compartilhamento de tela 720p60/1080p60 com captura estrita de áudio da aplicação (Zero Eco do Sistema)
- **Descrição:** O compartilhamento de tela deve transmitir vídeo fluido a 60 FPS (mínimo 720p, ideal 1080p) em trilha separada da chamada de voz e capturar automaticamente **apenas o áudio do processo (PID) da janela transmitida** via WASAPI Application Loopback (`include_tree = true`), sem seletor manual de processo e jamais capturando o áudio global do sistema (`PID 0`).
- **Critério de aceitação:** Ao compartilhar a janela de um jogo ou aplicativo, o receptor visualiza o rótulo `(Screen 60FPS)` (nunca rotulado incorretamente como câmera) e ouve o som exclusivo daquela aplicação sem ouvir a própria voz ecoando de volta; caso o usuário compartilhe a tela inteira (monitor), nenhum áudio global do sistema é capturado.

### RF-06 — Character Vault com fichas fiéis multi-sistema e mecânica Daggerheart sem Fear na ficha
- **Descrição:** O módulo `rpg.js` deve prover fichas interativas fiéis para **Daggerheart, D&D 5e, Call of Cthulhu 7e e Cyberpunk RED**, com troca instantânea de sistema via barra visual (`cfl-visual-sys-switcher`) e `<select>` sincronizado. A ficha de **Daggerheart** deve conter os 6 atributos com rolagem **2d12 de Dualidade (Hope & Fear)**, escada de **Limiares de Dano** (*Minor 1 HP / Major 2 HP / Severe 3 HP*), trilhas clicáveis de **Pips Marcáveis** (*HP, Stress, Armor Slots, Hope, Proficiency e Gold*) e **não deve conter Fear na ficha do jogador** (o Fear fica restrito ao painel **💀 GM Fear Pool** do Mestre).
- **Critério de aceitação:** O jogador alterna entre os 4 sistemas em 1 clique na aba Character Vault, marca/desmarca pips de HP, Stress, Armor e Hope que persistem automaticamente, rola 2d12 de Dualidade gerando cartões formatados no chat (`WITH HOPE`, `WITH FEAR` ou `CRITICAL SUCCESS`), e verifica que o marcador de Fear existe apenas na visão do Mestre.

### RF-07 — Tabuleiro VTT e Map Maker com suporte a Grades Quadradas e Hexagonais
- **Descrição:** O tabuleiro VTT deve suportar renderização geométrica, *token snapping* magnético e pintura de células de terreno (*Map Maker Painter*) tanto em **Grade Quadrada (`square`)** quanto em **Grades Hexagonais (`hex-pointy` e `hex-flat`)**, além de efeitos climáticos e névoa de guerra dinâmica (*Vision Shrouds*) recortada por tokens com luz ativa.
- **Critério de aceitação:** O usuário alterna a geometria da grade entre Quadrada, Hex Pointy-Top e Hex Flat-Top, pinta células de terreno com o Map Maker e solta um token no mapa; o token se alinha exatamente ao centro geométrico do quadrado ou hexágono mais próximo e sincroniza sua posição com a mesa.

### RF-08 — Cofre persistente em disco (Vault `.cfl`), Jukebox sincronizado e HUD Overlay
- **Descrição:** O sistema deve persistir fichas, mapas e configurações em disco via Tauri Vault (com exportação/importação de arquivos `.cfl`), sincronizar fila de músicas do YouTube (com resolução direta para faixas bloqueadas) e oferecer um HUD Overlay transparente (*click-through*) para uso dentro de jogos.
- **Critério de aceitação:** Ao exportar o cofre, um arquivo `.cfl` válido é gerado contendo todas as chaves de campanha; ao importar o arquivo, as fichas, NPCs e configurações são integralmente restaurados.

---

## 2. Requisitos Não Funcionais (RNF)

### RNF-01 — Resolução mínima 720p e fluidez de 60 FPS no Screen Share (Desempenho / Mensurável)
- **Descrição:** Toda transmissão de tela via WebRTC deve operar com resolução mínima de **1280×720 pixels (ideal 1920×1080)**, taxa alvo de **60 quadros por segundo**, `contentHint = 'motion'`, `degradationPreference = 'maintain-framerate'` e banda SDP de vídeo configurada em **2.000 kbps (mínimo) a 6.000 kbps (máximo)**.
- **Critério de aceitação:** A inspeção dos parâmetros do `RTCRtpSender` (`getParameters()`) e do SDP gerado comprova `maxFramerate === 60`, `minBitrate === 2000000`, `maxBitrate === 6000000`, `degradationPreference === 'maintain-framerate'` e presença da diretiva `b=AS:6000` na seção `m=video`.

### RNF-02 — Isolamento acústico absoluto do processo transmitido (Confiabilidade / Mensurável)
- **Descrição:** A captura de áudio de stream via WASAPI deve restringir-se 100% à árvore de processos (`PID > 0`, `include_tree = true`) da janela compartilhada, garantindo **0% de vazamento (zero pacotes PCM)** oriundos do processo do Conflict (`conflict.exe` / `msedgewebview2.exe`) ou do mixer global do sistema (`PID 0`).
- **Critério de aceitação:** Quando `target_pid == 0` ou `resolved_pid == std::process::id()`, o comando `start_app_audio_capture` aborta imediatamente retornando `Err`, garantindo zero emissão de eventos `rust-loopback-audio` de áudio global do sistema.

### RNF-03 — Tempo de resposta na troca de sistemas e marcação de Pips na ficha (Usabilidade / Mensurável)
- **Descrição:** A alternância entre sistemas de RPG no Character Vault (`applyCampaignSystem`) e a atualização visual/persistência de qualquer pip clicável (`wireInteractiveSheetPips`) devem concluir em no máximo **50 milissegundos** na thread principal, sem bloqueio de UI.
- **Critério de aceitação:** Testes automatizados de benchmark medindo a execução de `applyCampaignSystem` e o clique em `.cfl-pip` registram tempo de execução inferior a 50 ms em 100% das chamadas.

### RNF-04 — Precisão geométrica de snapping em grades Quadradas e Hexagonais (Confiabilidade / Mensurável)
- **Descrição:** As funções de conversão espacial `pixelToGridCell(x, y)` e `gridCellToPixelCenter(q, r)` devem manter erro de arredondamento radial **inferior a 1 pixel** em grades quadradas e hexagonais (`hex-pointy` e `hex-flat`) para qualquer tamanho de célula entre `32px` e `140px`.
- **Critério de aceitação:** Testes unitários verificam que, para 100 coordenadas `(q, r)` distintas, converter o centro `(cx, cy)` de volta via `pixelToGridCell(cx, cy)` retorna exatamente o mesmo par `(q, r)` com 100% de exatidão.

### RNF-05 — Portabilidade Node.js e Multiplataforma Desktop/Android (Manutenibilidade / Mensurável)
- **Descrição:** A camada JavaScript/Node.js deve instalar via `npm ci` com **0 erros de compilação nativa (`node-gyp`)**, e o código Rust de captura WASAPI deve estar isolado por diretivas `#[cfg(target_os = "windows")]` para permitir compilação limpa do APK Android (`aarch64-linux-android`).
- **Critério de aceitação:** Os comandos `npm ci`, `npm test` e `npm run lint` executam com código de saída `0` no GitHub Actions, e o target Android compila sem erros de dependências específicas do Windows.

### RF-09 — Histórico de alterações auditável (Mudança Surpresa B02E05)
- **Descrição:** Toda operação de criação (`create`), edição (`update`) ou exclusão (`delete`) de fichas de personagem, NPCs e tokens/elementos do VTT deve registrar através do componente central `AuditHistoryService` **quem** realizou a operação (`actorId`/`actorName`), **quando** ocorreu (`timestamp` ISO-8601) e **o que mudou** (`before`, `after` e `delta` de campos), disponibilizando consulta filtrável na interface (`📜 Histórico de Alterações`).
- **Critério de aceitação:** Ao criar uma ficha, editar um atributo (ex.: `hp` de `1` para `3`) e excluir um NPC, os três registros aparecem na consulta ordenados do mais recente ao mais antigo exibindo autor, data/hora e valores anteriores/novos; tentativas de registro com ação inválida ou sem autor são recusadas com erro explícito.

### RNF-06 — Desempenho de consulta e retenção do Histórico de Alterações (Desempenho / Mensurável)
- **Descrição:** A consulta filtrada do histórico (`queryHistory` por tipo de entidade, ação ou autor) deve retornar os resultados em no máximo **50 milissegundos** em uma base local contendo **1.000 registros**, mantendo limite máximo de 2.000 registros em buffer circular no `localStorage`.
- **Critério de aceitação:** Teste automatizado em `tests/audit_history.test.js` insere 1.000 registros consecutivos e executa buscas filtradas comprovando tempo de resposta inferior a 50 ms.
