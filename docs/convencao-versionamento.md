# Convenção de Versionamento — Conflict

## As 4 Regras de Versionamento

### 1. Repositório e Acesso
- O código-fonte e toda a documentação oficial ficam hospedados no repositório GitHub de **Marcelo Parolim Dias (`@Aeryn-Mintz`)** (`conflict_tauri`).
- Todos os commits são realizados de forma autenticada pela conta `@Aeryn-Mintz`.
- Caso o repositório esteja configurado como privado, o professor da disciplina (`Ippetroski@uepg.br`) possui acesso de leitura/colaborador concedido e verificado antes da submissão.

### 2. Branches e Nomenclatura
- A branch `main` (mainline) é protegida e representa sempre uma versão estável e funcional do sistema; o desenvolvimento de novas tarefas não é feito diretamente na `main`.
- As entregas oficiais da disciplina utilizam branches nomeadas exatamente conforme o roteiro (ex.: `entrega-parcial-01` criada a partir da `main`).
- Cada história de usuário, refatoração ou correção é desenvolvida em uma branch isolada criada a partir da `main` atualizada, seguindo o padrão `<tipo>/<escopo-curto>`:
  - `feat/<escopo>` — nova funcionalidade (ex.: `feat/daggerheart-sheet-pips`, `feat/vtt-hex-grid`)
  - `fix/<escopo>` — correção de defeito (ex.: `fix/wasapi-pid-only-audio`, `fix/screen-share-60fps`)
  - `docs/<escopo>` — documentação, specs e ADRs (ex.: `docs/entrega-parcial-01`)
  - `refactor/<escopo>` — melhoria interna de código sem alterar comportamento externo (ex.: `refactor/separate-rpg-from-av`)
  - `test/<escopo>` — adição ou evolução de testes automatizados (ex.: `test/hex-grid-math`)

### 3. Fusão (Merge) e Revisão Humana
- Toda integração de código ou documentação na `main` ocorre via **Pull Request (PR)** vinculado a um item do backlog (`specs/backlog.md`).
- Como o projeto é conduzido individualmente por `@Aeryn-Mintz`, todo PR criado (especialmente quando há auxílio de agentes de IA) passa obrigatoriamente por duas etapas antes do merge:
  1. Auditoria estática consultiva pelo agente `revisor` (`.github/agents/revisor.agent.md`);
  2. Revisão humana crítica linha a linha pelo autor (`@Aeryn-Mintz`) validando o checklist da Definição de Pronto.

### 4. Teste e Lint antes de Integrar (Integração Contínua — CI)
- Antes de abrir ou integrar um Pull Request, executa-se localmente `npm run lint` e `npm test`.
- O workflow de Integração Contínua no GitHub Actions executa automaticamente `npm ci`, `npm run lint` e `npm test` em todo push ou PR direcionado à `main`.
- Se qualquer teste falhar ou o linter reportar erro, a fusão do PR fica bloqueada até a correção na própria branch.

---

## Resolução de Conflitos de Merge
Quando duas branches de funcionalidades paralelas alterarem o mesmo trecho de um arquivo (ex.: `www/js/rpg.js` ou `www/js/av.js`) gerando conflito (Sommerville, 2019, p. 703):
1. Atualiza-se a branch do Pull Request com a versão mais recente da `main` (`git fetch origin && git merge origin/main`).
2. Inspeciona-se manualmente os blocos conflitantes (`<<<<<<<`, `=======`, `>>>>>>>`), preservando a integridade de ambas as funcionalidades sem sobrescrever código validado.
3. Após remover os marcadores de conflito, executa-se obrigatoriamente `npm run lint` e `npm test` localmente antes de enviar o commit de resolução.

## Protocolo se o Build Quebrar na `main` ("Nunca quebre a construção" — Sommerville, 2019, p. 678)
1. **Congelamento imediato de merges:** Nenhum novo Pull Request é integrado enquanto o status da branch `main` estiver quebrado (vermelho) no CI.
2. **Diagnóstico relâmpago (máximo 15 minutos):** Avalia-se se a falha é causada por um detalhe trivial de correção imediata via branch de hotfix.
3. **Reversão imediata (`git revert`):** Caso a correção não seja concluída e validada em até 15 minutos, o último merge na `main` é revertido imediatamente (`git revert -m 1 <commit-hash>`) para restaurar o build verde. O trabalho revertido retorna para uma branch dedicada onde um novo teste reproduzindo a falha deve ser adicionado antes de nova integração.

---

## Regra sobre Responsabilidade pelo Código Integrado
> **Regra de uma linha:** Todo código integrado à branch `main` — tenha sido escrito manualmente ou proposto por agentes/LLMs — é de responsabilidade técnica integral do autor e revisor humano do projeto, **Marcelo Parolim Dias (`@Aeryn-Mintz`)**.

