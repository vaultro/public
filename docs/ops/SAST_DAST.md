# SAST e DAST (H08)

## SAST

- **CodeQL** roda em toda PR/push `main` no job `codeql` de
  `.github/workflows/ci.yml` (`javascript-typescript`) e publica os achados no
  GitHub Security tab (`security-events: write`). Todas as actions do workflow
  são fixadas por SHA de commit (versão legível em comentário).
- **Slither** roda no job `slither` para Solidity, falhando em high/critical
  (`docs/ops/STATIC_ANALYSIS.md`).
- **Lint/type-check**, `security:secrets`, `security:no-dev-bypass`,
  `security:headers`, `security:audit:prod` e `security:licenses` fazem parte de
  `ci:gates` e bloqueiam o merge.

Triagem: qualquer finding high/critical de CodeQL ou Slither bloqueia o release.
Findings medium/low recebem dono e prazo no template de PR
(`.github/PULL_REQUEST_TEMPLATE.md`).

## DAST

`pnpm dast:smoke` executa um smoke **somente leitura** contra um único base URL
configurável (`VAULTRO_DAST_BASE_URL`) com os paths `/`, `/health`, `/api/status`
e `/prices`. Por padrão o alvo é `http://127.0.0.1:8787`: um pull request nunca
ataca produção. Um alvo não-local exige `VAULTRO_DAST_PRODUCTION_APPROVED=true`,
exportado apenas pelo deploy local aprovado (`deploy-workers.ts`).
Ele envia um marcador inerte (`vaultro-dast-<timestamp>`) em query string e
header, e verifica em cada resposta:

1. status HTTP 200;
2. `X-Content-Type-Options: nosniff`;
3. `Referrer-Policy` restritiva;
4. CSP no header ou no `<meta http-equiv>` da página;
5. o marcador **não** é refletido no corpo (sem XSS reflexivo no caminho testado);
6. nenhum marcador de `DEV_BYPASS_AUTH` aparece no corpo/CSP.

Resultado histórico de 24/11/2026: **4/4 hosts, 6/6 checks cada**
(`artifacts/dast-smoke.json`). Esse artefato é evidência da execução aprovada
anterior, não de uma execução de PR. O smoke de produção roda somente no deploy
local aprovado. Como o staging (H03) ainda não existe, um ambiente
de teste precisa exportar `VAULTRO_DAST_BASE_URL` apontando para um worker local;
as variáveis antigas `VAULTRO_APP_URL`, `VAULTRO_STATUS_URL`, `VAULTRO_RPC_URL` e
`VAULTRO_RELAYER_URL` foram removidas para evitar alvos implícitos de produção.

## Limites

O DAST aqui é um smoke de propriedades observáveis, não um scanner completo
como OWASP ZAP/Burp. Não dispara comandos destrutivos, não tenta login e não
testa autorização escrita. A cobertura de fluxos autenticados continua nos
testes E2E (J04) e nos runbooks de incidente.
