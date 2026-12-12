# Análise estática de contratos (D11)

## Ferramenta e versionamento

- Slither (`slither-analyzer==0.11.6`, fixado no CI).
- Execução no job `slither` de `.github/workflows/ci.yml`, separada do `ci:gates`
  porque exige Python.
- Comando local: `corepack pnpm security:slither` (pula se Slither não estiver
  instalado). No CI: `corepack pnpm security:slither:ci` falha se a ferramenta
  estiver ausente.

## Gate

- `--exclude-informational --exclude-low` mantém o relatório acionável.
- **High/critical**: quebra o job. Precisa ser corrigido ou triado com aprovação
  documentada antes de qualquer release.
- **Medium**: não quebra o job, mas entra na tabela de triagem com prazo e dono.
- Relatórios: `artifacts/slither-report.json` e `artifacts/slither-summary.md`,
  enviados como artifact do CI com retenção de 30 dias.

## Triagem

Toda findings nova precisa de uma linha em `docs/ops/STATIC_ANALYSIS.md`:

| Impacto | Detector | Arquivo/linha | Decisão | Dono | Prazo |
| --- | --- | --- | --- | --- | --- |
| — | — | — | Nenhuma finding pendente na baseline atual | — | — |

Decisões possíveis: `fix`, `false-positive` (com justificativa técnica) ou
`accepted-risk` (com aprovação e data de revisão). Nunca marque como falso
positivo sem explicar por quê o caminho é inalcançável.

## Estado local

Slither/Python não estão disponíveis nesta máquina de desenvolvimento, então o
gate foi validado apenas no modo `SKIPPED`; a execução real acontece no CI. O
resultado do primeiro run do CI deve ser registrado na tabela acima.
