# Instruções do Projeto — Conflict

## Objetivo do Sistema
O **Conflict** é uma plataforma integrada de comunicação P2P em tempo real (voz 48 kHz com DSP síncrono + RNNoise, vídeo e compartilhamento de tela 720p60/1080p60 com áudio isolado por aplicação) e Virtual Tabletop (VTT com Map Maker em grades quadradas e hexagonais + Character Vault fiel para Daggerheart, D&D 5e, Call of Cthulhu 7e e Cyberpunk RED), desenvolvida em **Node.js (JavaScript ES2022+) e Tauri v2**.

## Regra de Arquitetura Obrigatória (derivada do ADR-001)
- **Separação estrita de camadas e módulos (`www/js/` e `src-tauri/src/`):**
  1. `www/js/av.js` gerencia **exclusivamente** WebRTC P2P, dispositivos de hardware, sintonia SDP de 60 FPS (`b=AS:6000`), separação de trilhas de Voz (`voice-stream-<uid>`) vs. Stream (`screen-audio-<uid>`) e sliders independentes de volume. **Nunca** coloque templates de fichas de RPG dentro de `av.js`.
  2. `www/js/rpg.js` gerencia **exclusivamente** o Character Vault (`window.RPG_TEMPLATES`), a barra seletora instantânea de sistemas (`cfl-visual-sys-switcher`), as trilhas de Pips marcáveis (`wireInteractiveSheetPips`), os roladores de dados (2d12 Dualidade Hope & Fear, d20, d100), o painel de Iniciativa e o painel do Mestre (onde fica a `💀 GM Fear Pool`). **Fear nunca deve ser colocado na ficha de jogador de Daggerheart.**
  3. `www/js/vtt.js` (`VttGridEngine`) gerencia o tabuleiro virtual, câmera, iluminação dinâmica por token, Vision Shrouds e o motor matemático + Map Maker Cell Painter para grades quadradas (`square`) e hexagonais (`hex-pointy`, `hex-flat`).
  4. `www/js/core.js` gerencia o roteador central de rede (`ConflictBrowserMqttSocket`), deduplicação de pacotes (`recentPacketKeys`), temas glassmorphism e ponte com o cofre em disco.
  5. `src-tauri/src/audio_engine.rs` captura áudio via WASAPI **estritamente** quando um `PID > 0` de janela de aplicação é resolvido (`include_tree = true`), recusando `PID 0` para jamais capturar o áudio global do sistema nem gerar eco da chamada.

## Padrões e Convenções
- **Padrão de projeto principal:** *Strategy* para encapsular os templates/regras de cada sistema de RPG (`daggerheart`, `dnd`, `coc`, `cyberpunk`) e os cálculos geométricos de grade (`square`, `hex-pointy`, `hex-flat`).
- **Testabilidade:** Toda função matemática ou regra de negócio (conversão axial hexagonal `pixelToGridCell` / `gridCellToPixelCenter`, normalização de sistemas, cálculo de Dualidade 2d12, transformação SDP e deduplicação de pacotes) deve poder ser executada e testada em Node.js puro sem exigir janela gráfica.
- **Estilo:** JavaScript moderno (ES2022+), `const`/`let` (proibido `var`), identificadores de código em inglês e documentação em Português do Brasil.

## Comandos de Build, Lint e Teste
~~~bash
npm ci              # Instalação limpa de dependências Node.js
npm run lint        # Verificação estática de código (ESLint)
npm test            # Suíte automatizada de testes (Jest)
npx tauri dev       # Execução em modo de desenvolvimento Desktop
~~~

## Proibições Estritas
1. **Nunca** commitar segredos, tokens, senhas ou chaves privadas no repositório.
2. **Nunca** capturar áudio global do sistema (`PID 0`) no compartilhamento de tela nem misturar a trilha de áudio da stream na trilha de microfone (`window.soundboardDest`).
3. **Nunca** adicionar o atributo *Fear* na ficha de jogador de Daggerheart (o *Fear* pertence exclusivamente ao Mestre).
4. **Nunca** usar `eval()` ou `new Function()`, nem adicionar pacotes Node.js que exijam compilação nativa C++ (`node-gyp`).
5. **Nunca** alterar código de domínio sem criar ou atualizar o teste automatizado correspondente.

## Regra de Responsabilidade pelo Código Integrado
> Todo código integrado à branch `main` — tenha sido escrito manualmente ou proposto por agentes/LLMs — é de responsabilidade técnica integral do desenvolvedor humano responsável pelo projeto, **Marcelo Parolim Dias (`@Aeryn-Mintz`)**.

## Regra Adicional de Auditoria (derivada do ADR-002 — Mudança Surpresa)
- Toda operação de criação, edição ou exclusão de entidades persistentes (fichas, NPCs, tokens/mapa) deve passar pelo serviço centralizado `AuditHistoryService` (`www/js/audit_history.js`), sendo proibido espalhar lógicas paralelas de gravação de histórico fora desse módulo.
