# Exercício B02E05 — Mudança Surpresa do Projeto: Análise de Impacto

- **Sistema:** Conflict (Virtual Tabletop & Comunicação P2P)
- **Autor / Grupo:** Marcelo Parolim Dias (`@Aeryn-Mintz` — Desenvolvimento Individual)
- **Data da análise:** 27/11/2026 (Consolidado para entrega em 03/12/2026)

---

## A1. Solicitação de Mudança (1,0 ponto)

- **Texto oficial da mudança:** *"Histórico de alterações (igual para todos os grupos). Toda criação, edição ou exclusão registra quem, quando e o que mudou, e o histórico pode ser consultado."*
- **Data da solicitação:** 27/11/2026.
- **Tipo de manutenção/mudança (Sommerville, 2019, p. 235):** **Aperfeiçoamento do sistema** (*implementação de novos requisitos*).
- **Justificativa em uma frase:** Trata-se de aperfeiçoamento do sistema porque introduz uma funcionalidade inédita de auditoria e consulta de histórico para os usuários, sem corrigir uma falha prévia de funcionamento (reparo de defeito) nem adaptar o software a um novo sistema operacional ou hardware (adaptação à plataforma).

---

## A2. Análise de Impacto pela Rastreabilidade (3,0 pontos)

### Tabela de Requisitos Afetados e Novos

| RF/RNF | O que muda | Testes afetados | Componentes / arquivos reais no repositório | Novo? |
|---|---|---|---|---|
| **RF-06** | Criação e edição de fichas no Character Vault (`saveCharacterSheet`) e criação/exclusão de NPCs (`add-npc-btn`, `deleteNpc`) passam a invocar o serviço central de auditoria registrando autor, timestamp ISO e diff (`before` -> `after`). | `tests/audit_history.test.js` (criação/edição de ficha e exclusão de NPC) | `www/js/rpg.js`, `www/js/audit_history.js` | Não |
| **RF-07** | Criação, movimentação/edição e exclusão de tokens e células no VTT/Map Maker passam a registrar eventos de auditoria com coordenadas e autor. | `tests/audit_history.test.js` (registro de entidades de mapa/token) | `www/js/vtt.js`, `www/js/grid_mapmaker.js`, `www/js/audit_history.js` | Não |
| **RF-08** | O cofre local (`localStorage` / Tauri Vault `.cfl`) passa a armazenar e exportar também a chave `conflict_audit_history_v1` para preservar o histórico entre sessões. | `tests/audit_history.test.js` (persistência via `storageAdapter`) | `www/js/core.js`, `www/js/audit_history.js`, `www/app.html` | Não |
| **RF-09** | **Novo requisito funcional:** Registro obrigatório de criação, edição e exclusão (quem, quando e o que mudou) + interface modal (`#conflict-audit-modal`) com filtros por ação, tipo de item e autor, além de sincronização via WebSocket/MQTT (`audit_log_entry`). | `tests/audit_history.test.js` (suíte completa: `create`, `update`, `delete`, caminho triste e `queryHistory`) | `www/js/audit_history.js`, `www/app.html` | **Sim** |
| **RNF-06** | **Novo requisito não funcional mensurável:** A consulta e filtragem do histórico (`queryHistory`) deve responder em até **50 ms** para uma base local de **1.000 registros**, limitando o buffer circular a 2.000 entradas para não estourar a cota do `localStorage`. | `tests/audit_history.test.js` (benchmark automatizado com 1.000 inserções e `elapsedMs < 50`) | `www/js/audit_history.js` | **Sim** |

### O que NÃO muda no sistema (e por quê)
- **`RF-01` e `RF-02` (Ingresso em sala via MQTT e deduplicação de pacotes de rede):** Não sofrem alteração estrutural, pois o evento `audit_log_entry` apenas reutiliza o barramento JSON já existente em `core.js`.
- **`RF-03`, `RF-04`, `RF-05`, `RNF-01` e `RNF-02` (Chamadas de voz WebRTC, DSP Krisp-grade, Screen Share 60 FPS e captura de áudio WASAPI por PID):** Não mudam porque fluxos contínuos de mídia em tempo real (pacotes de voz/vídeo a cada 20 ms) não são entidades de domínio CRUD; registrar frames de áudio/vídeo no histórico inviabilizaria a memória e não faz parte do escopo de alterações de dados do usuário.
- **`RNF-04` e `RNF-05` (Precisão matemática axial quadrada/hexagonal e portabilidade sem `node-gyp`):** Permanecem inalterados porque `audit_history.js` é escrito em JavaScript puro (ES2022+) sem dependências nativas.

### Métrica de Rastreabilidade (Pressman e Maxim, 2021, seção 17.4.2, PDF p. 703–705)
- **Total de requisitos anteriores à mudança:** 13 (`RF-01` a `RF-08` e `RNF-01` a `RNF-05`).
- **Requisitos diretamente rastreados até código e teste automatizado:** 11 de 13 (**84,6% de cobertura de rastreabilidade direta**).
- **Requisitos que não puderam ser rastreados até teste automatizado unitário no CI (2 requisitos):** `RF-04` (percepção acústica do filtro de ruído de teclado mecânico em microfone físico) e `RF-05` / `RNF-02` em execução Linux (pois o loopback WASAPI depende da API nativa Win32 do Windows Desktop em `src-tauri/src/audio_engine.rs`, sendo validado por inspeção estática e teste de sistema manual no Windows).

---

## A3. Spec Atualizada (2,5 pontos)

Os requisitos **`RF-09`** e **`RNF-06`** foram adicionados oficialmente em [`specs/requisitos.md`](../specs/requisitos.md), cobrindo criação, edição, exclusão, recusa de entradas inválidas e consulta com meta quantitativa verificável (50 ms para 1.000 registros).

---

## A4. ADR da Mudança (2,0 pontos)

A decisão arquitetural completa (comparando **Componente Centralizado** vs. **Registro Espalhado**, indicando o peso do `RNF-06` e `RNF-05` e assumindo o custo de interceptação/memória) está documentada em [`docs/adr/ADR-002-historico-centralizado-alteracoes.md`](adr/ADR-002-historico-centralizado-alteracoes.md).

---

## A5. Estimativa e Encaixe no Sprint 2 (1,5 pontos)

- **Estimativa de esforço:** **5 horas** (equivalente a **5 Story Points** na escala do projeto), divididas em:
  - 1h: Análise de impacto, atualização da Spec (`RF-09`, `RNF-06`) e redação do `ADR-002`;
  - 1,5h: Escrita dos testes automatizados via TDD (`tests/audit_history.test.js`) e núcleo puro `AuditHistoryService`;
  - 1,5h: Acoplamento por *hooks* não intrusivos nas operações de Ficha, NPC e VTT + modal visual `📜 Histórico de Alterações`;
  - 1h: Validação no CI (GitHub Actions) e testes integrados na sala.
- **Efeito no Backlog e Decisão do Product Owner (`@Aeryn-Mintz`):**
  - **O que entra na Sprint 2 com prioridade máxima:** Item #11 — *"Implementar Serviço Centralizado de Histórico de Alterações (`RF-09` / `RNF-06`) com consulta filtrável e testes TDD"*.
  - **O que foi adiado/reduzido no backlog:** A expansão cosmética de novos temas sonoros para o Soundboard e ajustes secundários do HUD Overlay foram movidos para o final do backlog (* pós-entrega*), preservando os itens essenciais de qualidade, áudio/vídeo e VTT antes do corte de 03/12 às 12h00.
- **Orçamento e uso de créditos do agente Copilot:**
  - Para a análise de impacto e escrita desta documentação: **0 créditos gastos** (conforme regra do exercício).
  - Reserva para implementação/revisão na Sprint 2: **15 créditos** reservados da franquia mensal de 200 créditos do GitHub Copilot Student (restante da cota preservado para eventuais hotfixes de CI).
