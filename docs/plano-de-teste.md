# Plano de Teste — Conflict

## 1. O que será testado
- **Unidades lógicas puras em Node.js:**
  - Normalização de chaves de sistemas de RPG (`normalizeSystemKey`) e integridade dos templates HTML (`RPG_TEMPLATES`) garantindo presença das trilhas de Pips marcáveis de Daggerheart e **ausência total de campo de Fear na ficha do jogador**.
  - Matemática de rolagem de Dualidade 2d12 (Hope > Fear, Fear > Hope, empate = Crítico), d20 (D&D 5e) e d100 (Call of Cthulhu 7e: Regular, Hard, Extreme, Critical e Fumble).
  - Geometria espacial do VTT e Map Maker (`pixelToGridCell`, `gridCellToPixelCenter` e `snapPointToActiveGrid`) para grades quadradas (`square`) e hexagonais (`hex-pointy` e `hex-flat`).
  - Manipulação de SDP WebRTC (`prioritizeOpusInSdp` injetando `b=AS:6000` e parâmetros Opus estéreo 160 kbps), geração de metadados de trilha (`getLocalMediaMeta`), filtro de bloqueio de áudio de sistema em compartilhamentos de monitor inteiro e deduplicação de pacotes (`getPacketSignature` / `isDuplicate`).
- **Componentes e Integração:**
  - Persistência e sincronização bidirecional dos Pips clicáveis (`wireInteractiveSheetPips`) e dos sliders independentes de volume (`setPeerVoiceVolume` e `setPeerStreamVolume`).
- **Sistema e Aceitação (2 instâncias Desktop/Android):**
  - Chamada de voz P2P com *hot-swap* de microfone/fone, compartilhamento de janela de jogo a 60 FPS com áudio exclusivo do PID da aplicação (verificando ausência de eco da voz) e pintura colaborativa no Map Maker em grade hexagonal.

## 2. Níveis de teste
- **Unidade (automatizado no CI — Jest):** Execução em Node.js puro validando a matemática hexagonal axial, regras de Daggerheart/D&D/CoC, transformador SDP de 60 FPS e deduplicação de pacotes.
- **Componentes (automatizado no CI — Jest + JSDOM):** Montagem do Character Vault em DOM simulado, testando a troca de sistemas em 1 clique (`applyCampaignSystem`), marcação/limpeza de pips (`cfl-pip`), contadores `X/Max` e sincronização dos sliders de volume de Voz vs. Stream.
- **Sistema (semi-automatizado / manual com 2 clientes conectados):** Validação cruzada entre duas instâncias do Conflict na mesma sala testando WebRTC P2P, WASAPI PID Loopback e sincronização do Map Maker (`vtt_grid_sync`).
- **Aceitação (manual pelo Product Owner `@Aeryn-Mintz`):** Validação de cada história frente à tabela de critérios de aceitação abaixo.

## 3. Item do backlog com TDD (e pior candidato a TDD)
- **Candidato principal para TDD:** **Item #2 (Motor de Fichas Daggerheart, Pips Marcáveis e Dualidade 2d12)** e **Item #3 (Motor Geométrico Axial Quadrado e Hexagonal `VttGridEngine`)**. Os testes unitários de conversão `(x, y) <-> (q, r)` para hexágonos Pointy/Flat e os testes de invariantes da ficha Daggerheart (6 atributos, 12 pips de HP/Stress/Armor, 6 diamantes de Hope e 0 campos de Fear na ficha do jogador) são escritos primeiro falhando (*Red*), seguidos pela implementação mínima (*Green*) e refatoração (*Refactor*).
- **Pior candidato a TDD no backlog:** **Item #7 / #8 (Qualidade acústica subjetiva do filtro de voz em diferentes microfones físicos e estética visual das partículas climáticas / Vision Shrouds no Canvas)**, pois dependem de percepção sensorial humana e características físicas de hardware de áudio/GPU (Sommerville, 2019, p. 219–220).

## 4. Registro dos resultados
Os resultados de cada execução são versionados em `docs/resultados-testes.md` e auditados nos logs públicos do GitHub Actions a cada Pull Request:

| ID / Requisito testado | Cenário | Resultado esperado | Status | Data | Responsável |
|---|---|---|---|---|---|
| RF-06 / H3 | Validação da ficha Daggerheart | 6 atributos, limiares de dano, pips marcáveis funcionando e zero campos de Fear na ficha do jogador | Aprovado | 2026-11-19 | `@Aeryn-Mintz` |
| RF-07 / H6 | Reversibilidade `pixelToGridCell` <-> `gridCellToPixelCenter` em Hex Pointy/Flat | 100% das coordenadas `(q, r)` retornam ao mesmo hexágono com erro < 1px | Aprovado | 2026-11-19 | `@Aeryn-Mintz` |
| RF-05 / H2 | Compartilhamento de janela vs. monitor inteiro | Janela captura PID exclusivo; monitor inteiro retorna `null` na trilha de áudio (zero eco do sistema) | Aprovado | 2026-11-19 | `@Aeryn-Mintz` |

## 5. Cronograma previsto
- **Sprint 1 (Semanas 1 e 2):** Configuração do pipeline GitHub Actions (Jest + ESLint), TDD do Character Vault e ficha fiel de Daggerheart sem Fear (H3/H4), TDD do motor de grades Quadradas/Hexagonais e Map Maker (H6) e validação da separação de trilhas WebRTC 720p60 + WASAPI por PID (H2).
- **Sprint 2 (Semanas 3 e 4):** Testes de integração da malha híbrida MQTT/Virtual LAN (H1), adaptação e testes de regressão para a **mudança surpresa do professor**, testes de exportação/importação do Vault `.cfl` (H8) e consolidação do relatório de Code Smells.

---

## Tabela: 3 Histórias Mais Prioritárias × Critérios de Aceitação

| História | Critério de Aceitação (definido por `@Aeryn-Mintz`) | Tipo | Automatizável? |
|---|---|---|---|
| **H3 + H4** — Character Vault multi-sistema e ficha fiel de Daggerheart sem Fear | Clicar em qualquer botão da barra `.cfl-system-switcher-bar` ou alterar `#rpg-system-select` renderiza imediatamente o template correto (`daggerheart`, `dnd`, `coc` ou `cyberpunk`) e restaura os dados salvos daquele sistema. | Funcional | Sim (Componente / JSDOM) |
| **H3 + H4** — Character Vault multi-sistema e ficha fiel de Daggerheart sem Fear | Na ficha de Daggerheart, clicar no pip `#4` de HP, Stress, Armor ou Hope marca os pips `1` a `4`, atualiza o contador para `4/12` (ou `4/6`), salva no `localStorage`, e o template da ficha do jogador possui **0 inputs** com `data-key="fear"` (Fear existe apenas em `#gm-fear-pool-bar`). | Funcional | Sim (Unidade / Componente) |
| **H3 + H4** — Character Vault multi-sistema e ficha fiel de Daggerheart sem Fear | **(RNF-03)** A troca de sistema via `applyCampaignSystem()` e a atualização/persistência de um pip clicável executam em menos de **50 ms** na thread principal. | **Não Funcional** | Sim (Benchmark em Jest) |
| **H6** — VTT e Map Maker em Grades Quadradas e Hexagonais | Em todos os 3 modos (`square`, `hex-pointy` e `hex-flat`), soltar um token com `🧲 Snap` ativo move suas coordenadas `(left, top)` para o centro exato `(cx - w/2, cy - h/2)` da célula correspondente, e pintar uma célula no Map Maker grava `vttPaintedCells["q,r"]` e emite `vtt_grid_sync`. | Funcional | Sim (Unidade / Componente) |
| **H6** — VTT e Map Maker em Grades Quadradas e Hexagonais | **(RNF-04)** Para qualquer célula `(q, r)` no intervalo `[-20..20]` e tamanho de grade entre `32px` e `140px`, converter `(q, r)` para pixel via `gridCellToPixelCenter` e reconverter via `pixelToGridCell` devolve exatamente o mesmo par `(q, r)` com erro radial < 1 pixel. | **Não Funcional** | Sim (Unidade — Propriedade Matemática) |
| **H2** — Screen Share 720p60+ com áudio exclusivo da aplicação e sliders separados | Ao compartilhar uma janela de aplicativo (`window:<hwnd>:0`), a trilha de áudio da stream é anexada com classe `screen-audio-<uid>` separada de `voice-stream-<uid>`, permitindo silenciar a stream (`0%`) no slider `📺` mantendo a voz do colega em `100%` no slider `🎙️`. | Funcional | Sim (Componente / JSDOM) |
| **H2** — Screen Share 720p60+ com áudio exclusivo da aplicação e sliders separados | **(RNF-02)** Ao compartilhar um monitor inteiro (`sourceLabel` iniciando com `"screen:"` ou `"Entire screen"`), `createRustWasapiAudioTrack` e `start_app_audio_capture` recusam a captura de áudio global (`PID 0`), gerando **0 pacotes de áudio do sistema** e impedindo eco da chamada. | **Não Funcional** | Sim (Unidade / Mock Tauri IPC) |
| **H2** — Screen Share 720p60+ com áudio exclusivo da aplicação e sliders separados | **(RNF-01)** O SDP de oferta/resposta processado por `prioritizeOpusInSdp` injeta `b=AS:6000` na mídia de vídeo e `tuneOpusSender(sender, 'screen')` configura `degradationPreference: 'maintain-framerate'`, `maxFramerate: 60`, `minBitrate: 2000000` e `maxBitrate: 6000000`. | **Não Funcional** | Sim (Unidade) |
