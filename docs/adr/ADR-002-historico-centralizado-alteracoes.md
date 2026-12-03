# ADR-002: Serviço Centralizado de Histórico de Alterações (Audit Log)

- **Status:** Aceito
- **Data:** 2026-11-27
- **Autor:** Marcelo Parolim Dias (`@Aeryn-Mintz`)
- **Requisitos atendidos:** `RF-09` (Registro e consulta de criação, edição e exclusão) e `RNF-06` (Consulta filtrada em até 50 ms para 1.000 registros).

---

## Contexto
A mudança surpresa do projeto exige que toda criação, edição ou exclusão de entidades relevantes do sistema (fichas no Character Vault, NPCs do Mestre e tokens/elementos do VTT) registre **quem** realizou a ação, **quando** ocorreu e **o que mudou**, permitindo consulta posterior pelos participantes.

Precisamos decidir entre duas abordagens arquiteturais:
1. **Abordagem Espalhada:** Cada função de UI (`rpg.js`, `vtt.js`, `grid_mapmaker.js`) monta manualmente objetos de log, formata datas, calcula diffs e grava direto no `localStorage`.
2. **Abordagem Centralizada:** Um único módulo de domínio (`AuditHistoryService` em `www/js/audit_history.js`, exportável em Node.js e no Browser) concentra validação, cálculo de delta (`before` -> `after`), limite de retenção em memória, persistência e filtragem de consulta (`queryHistory`).

## Decisão
Escolhemos o **ponto centralizado (`AuditHistoryService` em `www/js/audit_history.js`)**, acionado por *wrappers/hooks* desacoplados sobre as operações de criação, edição e exclusão de fichas, NPCs e tokens.

### Qual RNF pesou na decisão?
Pesaram diretamente o **`RNF-06` (Desempenho de consulta <= 50 ms para 1.000 registros e teto de armazenamento)** e o **`RNF-05` (Testabilidade e manutenibilidade em Node.js puro sem DOM)**. Centralizar a estrutura em um array indexado em memória com buffer circular (`maxEntries = 2000`) garante busca linear filtrada em menos de 5 ms nos testes automatizados em Node.js e evita duplicação de código (*code smell* de código duplicado em `rpg.js` e `vtt.js`).

## Consequências e Custo Assumido
- **Benefícios:** Formato único de auditoria em todo o sistema; cálculo automático de *diff* campo a campo em edições; 100% testável via TDD (`tests/audit_history.test.js`) sem subir interface gráfica; impede que módulos diferentes gravem logs inconsistentes ou sem autor.
- **Custo assumido pela escolha:**
  1. **Acoplamento de todas as operações de escrita a um ponto único:** Se `recordChange()` lançasse uma exceção não tratada, poderia interromper fluxos críticos de salvamento (mitigado envolvendo o disparo de UI em `recordAppChange` com `try/catch` seguro, enquanto `recordChange` puro mantém validação estrita nos testes).
  2. **Custo extra de CPU e memória na serialização de snapshots (`before`/`after`):** Comparar estados via `JSON.stringify` e manter até 2.000 entradas no `localStorage` consome ~400 KB adicionais em disco/memória por campanha.
