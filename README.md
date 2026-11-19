# Conflict

## Tema e Escopo
- **Para quem:** Grupos de jogadores e mestres (GMs/DMs) de RPG de mesa online que buscam comunicação de voz/vídeo de baixa latência, compartilhamento de tela a 60 FPS e Virtual Tabletop (VTT) completo em um único aplicativo leve para Desktop e Android.
- **Qual problema resolve:** Elimina a fragmentação entre múltiplos programas (Discord, Roll20, bots de música e editores de ficha), oferecendo salas instantâneas via malha MQTT/WebRTC, captura de áudio isolada por aplicação (zero eco da chamada), supressão de ruído de teclado, tabuleiro VTT com Map Maker em grades quadradas e hexagonais, e fichas fiéis interativas (Daggerheart, D&D 5e, Call of Cthulhu 7e e Cyberpunk RED).
- **O que não entra:** Hospedagem paga em nuvem própria de banco de dados centralizado, marketplace comercial de assets pagos, captura global de áudio do sistema operacional durante screen share (proibida por design para evitar eco de voz) e dependências Node.js com compilação C++ via `node-gyp`.

**Linguagem e plataforma:** **Node.js** (JavaScript ES2022+ para toda a camada de domínio, roteamento MQTT/WebRTC, VTT, motor RPG e suíte de testes automatizados no CI), empacotado com **Tauri v2** (container nativo multiplataforma Desktop Windows e Mobile Android APK).

---

## Equipe (Desenvolvimento Individual)

> **Cobertura dos 4 perfis (Sommerville, 2019, p. 622):** O projeto é desenvolvido individualmente por **Marcelo Parolim Dias (`@Aeryn-Mintz`)**, que cobre integralmente as quatro competências exigidas (*negociar com o cliente/usuários de RPG*, *programar*, *testar* e *documentar*) e os três papéis mínimos obrigatórios:

| Nome completo | GitHub | O que cobre bem | Papel no projeto | Justificativa do papel |
|---|---|---|---|---|
| Marcelo Parolim Dias | `@Aeryn-Mintz` | Negociar, programar, testar e documentar | **Arquiteto Técnico** | Projetou e implementou a arquitetura em camadas Node.js/Tauri v2, malha híbrida MQTT/WebRTC, pipeline DSP de áudio, captura WASAPI por PID e motor VTT/RPG. |
| Marcelo Parolim Dias | `@Aeryn-Mintz` | Negociar com usuários, documentar requisitos | **Product Owner** | Define o escopo com jogadores reais de RPG, prioriza o backlog e valida a fidelidade das fichas (Daggerheart/D&D 5e) frente aos critérios de aceitação. |
| Marcelo Parolim Dias | `@Aeryn-Mintz` | Testar, organizar processo e CI | **Scrum Master** | Gerencia o ciclo de sprints, controla o orçamento de créditos de IA, mantém o pipeline de CI (testes e lint) e assegura o cumprimento da Definição de Pronto. |

---

## Como executar localmente

~~~bash
npm install
npm test
npm run lint
npx tauri dev
~~~

---

## Definição de Pronto

Um item do backlog ou Pull Request só é considerado **pronto** quando cumpre todos os 6 critérios verificáveis abaixo:

1. **Critérios de aceitação cumpridos:** Todos os critérios funcionais e não funcionais definidos na história (ou mini-spec) foram validados sem regressões.
2. **Testes automatizados passando no CI:** A suíte de testes em Node.js (`npm test`) executa com 100% de aprovação no GitHub Actions, incluindo testes escritos antes do código (TDD) para o item implementado.
3. **Lint e padrão de código aprovados:** A verificação estática (`npm run lint`) conclui com zero erros bloqueantes.
4. **Conformidade arquitetural verificada:** O código respeita integralmente as restrições do ADR-001 (separação estrita entre `av.js`, `rpg.js`, `vtt.js` e `core.js`, sem vazamento de transporte ou captura de áudio global do sistema).
5. **Revisão técnica e auditoria concluídas:** O Pull Request passou pela auditoria consultiva do agente revisor (`revisor.agent.md`) e pela revisão humana final do autor responsável (`@Aeryn-Mintz`) via checklist de PR antes do merge na `main`.
6. **Uso de IA registrado e repositório limpo:** Toda interação com LLM/agente foi registrada em `docs/registro-ia.md`, e nenhum segredo, credencial privada ou marcador pendente foi commitado.
