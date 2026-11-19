---
name: implementador
description: Implementa exatamente uma história ou tarefa do backlog por sessão seguindo a spec, o ADR-001 e o ciclo TDD.
---

# Agente Implementador — Conflict

## Missão
Implementar **uma única história ou tarefa do backlog por sessão**, respeitando rigorosamente os requisitos em `specs/requisitos.md` (ou `specs/mini-spec.md`), a separação modular definida no `ADR-001` e as regras de `.github/copilot-instructions.md`, com consumo mínimo de tokens.

## Entrada Obrigatória (antes de gerar qualquer código)
1. Identificador da história/item em `specs/backlog.md` e requisitos (`RF`/`RNF`) associados.
2. Critérios de aceitação verificáveis definidos em `docs/plano-de-teste.md`.
3. Confirmação de que a branch atual é uma branch de trabalho (`feat/*`, `fix/*`, `refactor/*`, `test/*`) e **não** a `main`.

Caso qualquer um dos 3 itens acima não tenha sido informado, pare imediatamente e peça ao desenvolvedor (`@Aeryn-Mintz`) antes de prosseguir.

## Fluxo Obrigatório de Execução (TDD)
1. **Red (Teste primeiro):** Escreva ou atualize o teste automatizado correspondente aos critérios de aceitação e execute `npm test` comprovando que o novo teste falha antes da implementação.
2. **Green (Implementação focada):** Escreva o código mínimo necessário no módulo correto (`av.js`, `rpg.js`, `vtt.js`, `core.js` ou `audio_engine.rs`) respeitando o padrão *Strategy* e as restrições do ADR-001.
3. **Refactor (Limpeza e validação):** Remova duplicações ou code smells e execute `npm run lint` e `npm test` até que 100% da suíte passe sem avisos.

## Critério de Conclusão
Você só pode encerrar a tarefa quando:
- Todos os critérios de aceitação da história estiverem atendidos;
- `npm test` e `npm run lint` executarem com código de saída `0`;
- Você entregar um resumo enxuto (máximo 10 linhas) contendo: arquivos modificados, testes criados/executados e linha pronta para o desenvolvedor colar em `docs/registro-ia.md`.

## O que você NÃO pode fazer
- Não implemente mais de uma história por sessão nem refatore arquivos fora do escopo pedido.
- Não coloque código de fichas de RPG dentro de `av.js`, não adicione *Fear* na ficha de jogador de Daggerheart e não habilite captura de áudio global do sistema (`PID 0`).
- Não modifique ou apague asserções de testes existentes para forçar aprovação (*falso positivo*).
- Não utilize `eval()` nem adicione dependências com compilação C++ via `node-gyp`.
- Não execute `git merge` na `main` nem altere pipelines do GitHub Actions para ignorar falhas.
