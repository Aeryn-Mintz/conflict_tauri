# Registro de Resultados de Testes — Conflict

> Este documento registra exclusivamente os testes **efetivamente executados** no projeto, distinguindo de forma transparente as verificações **automatizadas via Node.js (`npm test` e GitHub Actions CI)** das validações **manuais de sistema em hardware Windows real** (microfone físico e WASAPI).

## 1. Execução Automatizada (`npm test` — Node.js Test Runner & GitHub Actions CI)

Comando executado localmente e no pipeline `.github/workflows/ci.yml`:
~~~bash
npm run lint
npm test
~~~

| Arquivo de Teste | ID / Requisito e História | Cenário Verificado (Incluindo Casos de Recusa) | Método | Resultado Obtido | Data | Responsável |
|---|---|---|---|---|---|---|
| `tests/audit_history.test.js` | `RF-09` (Mudança Surpresa) | Criação (`create`), edição com cálculo de delta (`update`) e exclusão (`delete`) registrando quem, quando e o que mudou | Automatizado (`node:test`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |
| `tests/audit_history.test.js` | `RF-09` (Caminho Triste) | Recusa explícita (`Error`) ao tentar registrar ação inválida (`"hack"`) ou registro sem identificação de autor (`actorName` vazio) | Automatizado (`node:test`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |
| `tests/audit_history.test.js` | `RNF-06` (Desempenho) | Inserção de 1.000 registros e consulta filtrada (`queryHistory`) respondendo em `< 50 ms` (~2 a 4 ms medidos) | Automatizado (`node:test`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |
| `tests/core_features.test.js` | `RF-06` / `H3`, `H4` | Normalização de chaves (`normalizeSystemKey`), presença dos 6 atributos, limiares e pips marcáveis na ficha Daggerheart e **ausência total de `fear` na ficha do jogador** | Automatizado (`node:test` + `vm`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |
| `tests/core_features.test.js` | `RF-07`, `RNF-04` / `H6` | Reversibilidade exata `gridCellToPixelCenter(q,r)` <-> `pixelToGridCell(cx,cy)` e *token snapping* com erro radial `<= 1px` nos modos `square`, `hex-pointy` e `hex-flat` | Automatizado (`node:test` + `vm`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |
| `tests/core_features.test.js` | `RF-05`, `RNF-01`, `RNF-02` / `H2` | Sintonia `tuneOpusSender` em 60 FPS (`maintain-framerate`, 6 Mbps), SDP Opus 48 kHz estéreo válido e bloqueio imediato (`null`) ao compartilhar monitor inteiro (`screen:0:0`) | Automatizado (`node:test` + `vm`) | **Aprovado (Pass)** | 2026-12-03 | `@Aeryn-Mintz` |

---

## 2. Execução Manual de Sistema em Ambiente Real (`npx tauri dev` — Windows 11)

| ID / Requisito | Cenário Testado Manualmente | Como foi executado | Resultado Observado | Data | Responsável |
|---|---|---|---|---|---|
| `RF-03`, `RF-04` / `H5` | Chamada entre 2 clientes (`Aeryn_Mintz` e `mavi`) com filtro DSP de teclado e ponte CGNAT | Duas instâncias conectadas na mesma sala em redes distintas (CGNAT), testando fala contínua, cliques de teclado e sliders separados `🎙️` / `📺` | **Aprovado** (áudio transmitido via ponte 32 kHz durante negociação ICE e sem cliques de teclado abrindo o gate) | 2026-12-03 | `@Aeryn-Mintz` |
| `RF-05`, `RNF-02` / `H2` | Captura WASAPI exclusiva por janela de aplicativo no Windows | Compartilhamento de janela específica via `Share Screen` verificando captura apenas do PID alvo sem retorno/eco da voz da chamada | **Aprovado** | 2026-12-02 | `@Aeryn-Mintz` |
| `RF-06`, `RF-07` / `H3`, `H6` | Troca de sistemas no dropdown glassmorphism e expansão do mapa VTT até `12000x8000` | Inspeção interativa no Character Vault (marcação e limpeza `↺` de pips) e pintura de células quadradas/hexagonais no Map Maker | **Aprovado** | 2026-12-03 | `@Aeryn-Mintz` |
