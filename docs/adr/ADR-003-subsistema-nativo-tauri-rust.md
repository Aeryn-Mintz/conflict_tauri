# ADR-003: Uso de Node.js / JavaScript para Domínio com Subsistema Nativo Tauri v2 (Rust)

- **Status:** Aceito
- **Data:** 2026-11-19
- **Autor:** Marcelo Parolim Dias (`@Aeryn-Mintz`)
- **Requisitos atendidos:** `RNF-02` (Isolamento acústico estrito por PID via WASAPI) e `RNF-05` (Portabilidade Desktop Windows e Mobile Android sem `node-gyp`).

---

## Contexto
Conforme a rubrica da disciplina, a linguagem base do projeto é **Node.js** (JavaScript), exigindo-se justificativa em ADR caso qualquer parte do repositório utilize outra linguagem. Toda a lógica de negócio, fichas de RPG, geometria hexagonal/quadrada, histórico de auditoria (`audit_history.js`), sinalização WebRTC e testes automatizados (`npm test`) do Conflict são escritos em **Node.js / JavaScript (ES2022+)**. Contudo, o empacotamento da janela desktop/mobile e o acesso à API de áudio isolado por processo do Windows 10/11 exigem um container nativo.

## Alternativas Consideradas
1. **Electron + Módulos C++ Nativos (`node-gyp`):** Rejeitada porque falha em máquinas sem Visual Studio C++ Build Tools, gera instaladores >180 MB e não compila para Android APK.
2. **Aplicação Web pura no navegador:** Rejeitada porque navegadores comuns não permitem captura WASAPI isolada por PID de janela sem exibir seletores limitados ou capturar áudio global do sistema.
3. **Domínio em Node.js/JS + Container Tauri v2 (Rust):** Mantém 100% das regras de negócio e testes em Node.js, delegando ao binário leve do Tauri apenas o container WebView e o loopback WASAPI (`#[cfg(target_os = "windows")]`).

## Decisão
Manter **Node.js / JavaScript** como linguagem principal de todas as camadas avaliadas e testadas no CI (`www/js/` e `tests/`), utilizando **Tauri v2 (Rust)** exclusivamente como camada de infraestrutura nativa de empacotamento Desktop/Android (`src-tauri/`).

## Consequências
- **Positivas:** Suíte de testes (`npm test`) e linter (`npm run lint`) rodam em segundos no GitHub Actions usando apenas Node.js 20, enquanto o usuário final obtém binário leve (~10 MB), suporte Android APK e áudio de stream isolado por PID sem eco.
- **Negativas / Custo:** Exige toolchain Rust (`cargo`) apenas na máquina do desenvolvedor que for compilar um novo executável `.exe`/`.apk`, sem afetar a execução dos testes de regras de negócio em Node.js.
