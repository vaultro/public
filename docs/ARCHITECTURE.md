# Arquitetura por domínios (guia para novos devs)

O objetivo é que uma pessoa consiga trabalhar **somente no seu domínio**, sem
precisar clonar, ler ou ter acesso a todo o sistema. Cada domínio tem uma
fronteira explícita de importação, validada por `pnpm arch:boundaries` no CI.

| Domínio | Caminho | Responsabilidade | Pode depender de |
| --- | --- | --- | --- |
| App / wallet | `src/` | UI React, popup, motores locais, vault cifrado, i18n | `@vaultro/shared`, SDK |
| Shared | `packages/shared/src/` | Contratos comuns: validação, correlation, rate limit, idempotência, alertas, CORS, server-timing | nada (biblioteca base) |
| SDK | `packages/sdk/src/` | API pública para integradores | shared |
| Worker `relayer` | `WORKERS/relayer/src/` | Intents, gasless, nonce, notificações, admin, outbox | shared |
| Worker `rpc` | `WORKERS/rpc/src/` | Proxy RPC multi-chain, cache D1, failover | shared |
| Worker `price` / `aggregator` / `token` / `history` | `WORKERS/<nome>/src/` | Dados de mercado, cotações, metadados e histórico | shared |
| Worker `download` / `registry` / `docs` / `status` | `WORKERS/<nome>/src/` | Distribuição, merchant/handle, documentação, status | shared |
| Contratos | `DEPLOYAR/contracts/` | Solidity upgradeable, tests Hardhat, deploys CREATE3 | nada do app/workers |
| Desktop / extensão / mobile | `electron/`, `dist-extension/`, `android/`, `ios/` | Wrappers da mesma build web | artefatos do app |

## Regra de ouro

Um módulo **nunca** importa código de outro domínio diretamente. Se precisar de
algo comum, a peça vai para `packages/shared` e é exposta pelo `exports` do
pacote `@vaultro/shared`. O guard `scripts/check-module-boundaries.ts` falha em
qualquer `import` que cruze a fronteira (inclusive imports relativos como
`../../src/...`).

Exceções intencionais e já documentadas:
- ABIs geradas ficam em `src/constants/abis/` (cópia local, não import de `DEPLOYAR`).
- Testes em `tests/` podem importar vários domínios para integração.
- `scripts/` é ferramenta de repositório: orquestra domínios, não é dependência
  de runtime.

## Configuração e segredos

- Nenhum `.env` ou secret fica no repositório. Bindings e secrets vivem no
  Cloudflare (inventário em `docs/ops/SECRETS_INVENTORY.md`).
- Um dev de UI não precisa de chaves de relayer; um dev de relayer não precisa
  de credenciais de deploy de contrato. Cada domínio usa apenas seus bindings.
- Deploy é feito pelo pipeline com `VAULTRO_DEPLOY_APPROVAL`, nunca por acceso
  direto ao painel de produção.

## Contratos entre domínios

- Workers expõem rotas versionadas (`docs/ops/API_VERSIONING.md`) e schemas
  validados por `@vaultro/shared/validation`.
- Eventos assíncronos passam pelo outbox D1 + cron (`docs/ops/QUEUE_DECISION.md`),
  não por chamadas diretas entre workers.
- Identidade de uma request é preservada por `X-Vaultro-Correlation-Id`
  (`packages/shared/src/correlation.ts`).

## Como escolher onde colocar código novo

1. É regra de negócio usada por mais de um worker? → `packages/shared`.
2. É lógica de um worker apenas? → `WORKERS/<worker>/src/`.
3. É lógica da carteira que roda no cliente? → `src/`.
4. É contrato on-chain? → `DEPLOYAR/contracts/`.
5. É ferramenta de CI/release? → `scripts/`.

Nunca crie um "utils" global fora dessas fronteiras. Se a regra parecer ambígua,
o guard de fronteiras é a autoridade.
