# Build reproduzível e paridade de source (D13/D14)

## Dependências fixadas (D14)

`DEPLOYAR/package.json` e `DEPLOYAR/pnpm-lock.yaml` fixam exatamente:

| Pacote | Versão |
| --- | --- |
| `@openzeppelin/contracts` | 5.6.1 |
| `@openzeppelin/contracts-upgradeable` | 5.6.1 |
| `hardhat` | 2.28.0 |
| `solc` | 0.8.39 |

`DEPLOYAR/hardhat.config.ts` usa `0.8.39` em todos os compiladores, inclusive o
override `runs: 1` do Jackpot. O gate `deps:check:pinned` (no `ci:gates`) falha se
algum desses valores mudar sem atualização intencional deste documento e do lockfile.

Atualizações de dependência exigem: revisão de changelog upstream, `contract:test`,
`contract:test:storage-layout`, novo build e — se o bytecode mudar — nova stack com
salt novo na Sepolia.

## Paridade de source (D13)

`pnpm contract:verify:parity` valida, para cada endereço do record de deploy:

1. bytecode de runtime on-chain igual ao `deployedBytecode` do artefato local;
2. slot EIP-1967 de cada proxy apontando para a implementação registrada;
3. source verificado no Etherscan (`ETHERSCAN_API_KEY` do ambiente).

Contratos com imutáveis de construtor (`VaultroPermit`, `VaultroRebalancer`,
`Vaultro7702Delegate`) têm os endereços conhecidos normalizados antes da comparação,
porque o artefato guarda placeholders onde o bytecode deployed contém os valores.

Uso local sem rede/explorer: `pnpm contract:verify:parity:offline`. No CI, o job
`parity` roda a versão completa com `secrets.ETHERSCAN_API_KEY`.

Resultado da execução local em 23/11/2026: release `vaultro2027jackpot`,
15 endereços, bytecode/slots/explorer OK.
