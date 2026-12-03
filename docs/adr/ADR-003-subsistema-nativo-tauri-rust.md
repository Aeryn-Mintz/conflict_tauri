# ADR-003: Escolha da Linguagem Principal (Node.js vs. Java) e Subsistema Nativo Tauri v2 (Rust)

- **Status:** Aceito
- **Data:** 2026-11-28
- **Autor:** Marcelo Parolim Dias (`@Aeryn-Mintz`)
- **Requisitos atendidos:** `RNF-01` (Baixa latência e 60 FPS em WebRTC), `RNF-02` (Isolamento acústico estrito por PID via WASAPI) e `RNF-05` (Portabilidade Desktop Windows e Mobile Android sem `node-gyp`).

---

## Contexto
O roteiro da disciplina define **Node.js** ou **Java** como linguagens padrão do projeto, permitindo o uso complementar de outra linguagem mediante justificativa formal em ADR contendo contexto, alternativas consideradas e consequências.

O **Conflict** precisa atender simultaneamente:
1. Interface rica de Virtual Tabletop (múltiplas camadas de HTML5 Canvas 2D para grades quadradas/hexagonais e névoa de guerra), fichas dinâmicas e pilha nativa **WebRTC** (Opus 48 kHz + vídeo 60 FPS);
2. Execução rápida de testes unitários e de requisitos não funcionais em integração contínua (GitHub Actions);
3. Empacotamento leve para Windows (`.exe`) e Android (`.apk`) com acesso à API Win32/WASAPI Application Loopback (`PID > 0`) para capturar apenas o áudio da janela transmitida, sem eco da chamada de voz.

## Alternativas Consideradas

1. **Java (JDK 21 + JavaFX / Swing):**
   - *Vantagens:* Tipagem estática forte, ecossistema maduro de testes (JUnit 5) e suporte oficial direto na disciplina.
   - *Por que foi rejeitada:* JavaFX/Swing não possuem implementação nativa integrada da pilha **WebRTC** moderna (exigindo bindings C/C++ complexos como `webrtc-java` ou `libjitsi`), dificultam o empacotamento unificado para Android APK a partir da mesma UI desktop e demandam embutir uma JRE pesada (>120 MB) no instalador do usuário.
2. **Node.js + Electron Puro (com addons C++ via `node-gyp`):**
   - *Vantagens:* Possui WebRTC nativo via Chromium e toda a base em JavaScript.
   - *Por que foi rejeitada:* Pacotes de captura de áudio por processo ou rede virtual em Electron dependem de compilação C++ via `node-gyp` (violando o `RNF-05` em ambientes limpos/CI), geram executáveis acima de 180 MB, consomem muita RAM durante jogos e **não compilam para Android APK**.
3. **Node.js (JavaScript ES2022+) para Domínio/Testes + Tauri v2 (Rust) para Camada Nativa (Escolhida):**
   - *Vantagens:* Toda a lógica de negócio (`rpg.js`, `grid_mapmaker.js`, `audit_history.js`, `av.js`, `core.js`) e 100% da suíte automatizada (`npm test` / `node --test`) permanecem em **Node.js puro**, enquanto o Tauri v2 usa a WebView nativa do SO e isola em Rust apenas o empacotamento e o loopback de áudio WASAPI.

## Decisão
Adotar **Node.js (JavaScript ES2022+)** como linguagem principal de toda a lógica de domínio, interface, roteamento e testes automatizados no CI, combinada ao **Tauri v2 (Rust)** estritamente na camada de infraestrutura nativa (`src-tauri/`).

## Consequências (Incluindo o Impacto do Rust na Parte Nativa)

### Positivas
- **CI rápida e sem atrito em Node.js puro:** O GitHub Actions executa `npm run lint` e `npm test` em menos de 3 segundos em Ubuntu usando apenas Node.js 20, sem precisar compilar Rust para validar as regras de negócio, fichas, geometria hexagonal ou histórico de auditoria.
- **Segurança de memória e acesso direto ao WASAPI por PID no Rust:** Na camada nativa (`src-tauri/src/audio_engine.rs`), o Rust permite invocar a API Win32/WASAPI (`new_application_loopback_client(resolved_pid, true)`) com segurança de threads (`Arc<AtomicBool>`, `Mutex`), zero *garbage collection pauses* no buffer de áudio de 48 kHz e binário final ~90% menor (~10 MB) que Electron ou JavaFX.
- **Suporte real a Desktop e Android:** O isolamento por compilação condicional (`#[cfg(target_os = "windows")]`) permite gerar tanto o executável Windows quanto o APK Android (`aarch64`).

### Negativas / Custos Assumidos do Rust
- **Curva de aprendizado e complexidade de build nativo:** A equipe precisa lidar com o verificador de empréstimos (*borrow checker*) do Rust, serialização na fronteira assíncrona Tauri IPC (`serde` / Base64 PCM) e tempo maior de compilação inicial do Cargo (`npx tauri dev` / `cargo build`) na máquina local.
- **Testabilidade dividida por plataforma:** Enquanto 100% do domínio em Node.js é testado automaticamente no CI Linux, o trecho específico Win32/WASAPI em Rust (`#[cfg(target_os = "windows")]`) só pode ser exercitado em sua totalidade acústica em ambiente Windows real, exigindo testes manuais complementares documentados em `docs/resultados-testes.md`.
