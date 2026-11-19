# Mini-Spec — Ticket Vago Reescrito

## Ticket original (vago)
> "O áudio da stream está dando eco na voz do pessoal, a tela parece slideshow, o seletor de sistema da ficha travou e o Daggerheart precisa ter tudo marcável sem Fear na ficha."

---

## 1. Objetivo e para quem
Garantir que **jogadores e mestres (GMs)** em uma sessão do Conflict consigam:
1. Compartilhar janelas de jogos/aplicativos a **60 FPS (mínimo 720p)** capturando **exclusivamente o áudio do aplicativo transmitido** (sem seletor manual e sem capturar áudio global do sistema que causava eco na chamada de voz), em trilhas WebRTC separadas com sliders independentes de volume.
2. Alternar instantaneamente entre sistemas de RPG no **Character Vault** e utilizar uma ficha de **Daggerheart** fiel ao sistema original, com todas as trilhas marcáveis por pips interativos e o recurso **Fear** restrito ao painel do Mestre.

## 2. Critérios de aceitação verificáveis
1. **Captura de áudio estrita por PID da janela (`src-tauri/src/audio_engine.rs` e `www/js/av.js`):**
   - Ao iniciar o compartilhamento de tela (`getDisplayMedia` com `audio: false`), `av.js` lê `vTrack.label` e aciona `start_app_audio_capture`.
   - O backend Rust resolve o `HWND` ou título da janela para seu `PID` real via Win32 `GetWindowThreadProcessId`. Se `resolved_pid > 0` e diferente do PID do Conflict, captura apenas a árvore daquele processo (`include_tree = true`). Se for compartilhamento de monitor inteiro (`PID 0`), recusa a captura de áudio do sistema para impedir eco das vozes da chamada.
2. **Separação de trilhas WebRTC e Sliders de Volume Independentes (`www/js/av.js` e `www/js/core.js`):**
   - A trilha de voz do microfone (`voice-stream-<uid>`) e a trilha de áudio da janela compartilhada (`screen-audio-<uid>`) trafegam em `MediaStreamDestination` separados e são identificadas no receptor via `window.peerMediaMeta`.
   - Cada cartão de membro conectado exibe dois sliders independentes (`🎙️` Voz e `📺` Stream), sincronizados em duas vias com o slider sobreposto ao vídeo da stream.
3. **Travamento de 60 FPS e mínimo 720p no vídeo da stream (`www/js/av.js`):**
   - A trilha de vídeo da stream define `vTrack.contentHint = 'motion'`, `degradationPreference = 'maintain-framerate'`, `maxFramerate = 60`, `minBitrate = 2000000`, `maxBitrate = 6000000` e injeta `b=AS:6000` no SDP.
4. **Seletor de sistema blindado e Ficha Daggerheart fiel (`www/js/rpg.js`):**
   - O Character Vault exibe uma barra visual de 1 clique (`🗡️ Daggerheart`, `🐉 D&D 5e`, `🐙 Call of Cthulhu 7e`, `🦾 Cyberpunk RED`) sincronizada em fase de captura com `#rpg-system-select`.
   - A ficha de Daggerheart renderiza os 6 atributos com botões de rolagem **2d12 Hope & Fear**, a barra de **Limiares de Dano** (*Minor 1 HP / Major 2 HP / Severe 3 HP*), trilhas clicáveis de pips para **HP (12), Stress (12), Armor Slots (12), Hope (6 diamantes), Proficiency (6 círculos) e Gold (Handfuls/Bags)**, sem campo de Fear na ficha do jogador (o **💀 GM Fear Pool** de 12 diamantes é renderizado apenas na visão do Mestre).

## 3. Requisito Não Funcional mensurável
- **RNF-01 & RNF-02 (Fluidez 60 FPS e Isolamento Acústico):** O sender WebRTC de vídeo deve manter `maxFramerate: 60` com piso de `2.000 kbps`, e o motor WASAPI deve emitir **0 pacotes PCM** quando `resolved_pid == 0` (monitor inteiro), eliminando 100% do eco acústico da chamada de voz.

## 4. Contexto de arquitetura
- **Separação de responsabilidades em camadas:**
  - `www/js/av.js` gerencia exclusivamente dispositivos de hardware, sinalização WebRTC, trilhas separadas de voz/stream e sliders de volume.
  - `www/js/no_changes/audio_dsp.js` processa o microfone em uma cadeia WebAudio 100% síncrona (evitando *buffer starvation* por jitter de IPC).
  - `www/js/rpg.js` concentra todos os templates de fichas (`window.RPG_TEMPLATES`), lógica de pips interativos (`wireInteractiveSheetPips`), roladores de dados (2d12 Dualidade, d20, d100) e painel do Mestre.
  - `src-tauri/src/audio_engine.rs` isola as chamadas nativas Win32/WASAPI sob `#[cfg(target_os = "windows")]`.

## 5. Armadilha conhecida (Edge Case)
- **WebRTC remove `track.label` na transmissão entre pares e WebView2 separa processos de áudio:**
  1. No padrão WebRTC, a propriedade `MediaStreamTrack.label` não é transmitida no SDP para o par remoto (chegando como um UUID genérico), o que fazia o receptor classificar o compartilhamento de tela como `(Camera)` e duplicar tags `<audio>`. A solução implementada transmite os IDs exatos das trilhas em `mediaMeta` (`screenStreamId`, `screenVideoTrackId`, `screenAudioTrackId`) junto aos pacotes `offer`, `answer` e `call_state`.
  2. No Tauri v2 (Windows), as tags `<audio>` da chamada são reproduzidas por subprocessos `msedgewebview2.exe` desacoplados da árvore principal do `conflict.exe`. Por isso, capturar "áudio do desktop excluindo o PID do Conflict" ainda capturava o `msedgewebview2.exe` e gerava eco. A proibição estrita de `PID 0` (capturando apenas o PID explícito da janela do jogo/app compartilhado) resolve a raiz do problema.
