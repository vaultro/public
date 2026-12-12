# Revisão adversarial: reentrância, oráculos e slippage (D17)

## Reentrância

| Superfície | Proteção | Evidência |
| --- | --- | --- |
| `VaultroSettler._settleIntent` | `nonReentrant` + simulação obrigatória antes do broadcast + allowlist `(target, selector)` | `VaultroHardening.test.ts`, `tests/unit/tx-simulation.test.ts` |
| `VaultroFee` withdraw/rescue/refuel | `nonReentrant`; `withdrawAll`/`rescueAll` permanecem disponíveis na pausa | `VaultroPauseGuardian.test.ts`, `VaultroInvariants.test.ts` |
| `VaultroJackpot` draw/claim | `nonReentrant` em `DrawPay` e `claimPrize`; salt público e reveal permissionless | `VaultroJackpotDrawHardening.test.ts`, `VaultroInvariants.test.ts` |
| `VaultroRecoveryTSS` | `nonReentrant` em `recoverSeedTSS` e nas rotas de configuração; gateway valida `user == activeIntentUser` | `VaultroRecoveryUnauthorizedInitiationPoC.test.ts`, `VaultroGuardianRotation.test.ts` |
| `VaultroPermit` | Sem callbacks: `pull` só transfere via `safeTransferFrom` para o Settler e consome o cap antes da transferência | `VaultroInvariants.test.ts` (D16) |

Nenhuma função observada faz chamada externa antes de atualizar o estado que
governa a própria chamada (checks-effects-interactions). Contratos de terceiros
só são chamados por alvos/seletores allowlisted.

## Oráculos e dados de preço

- Preço vem de `price.vaultro.com.br` com fallback entre providers, circuit breaker
  e quórum 2-de-3 no RPC (`RPC_FAILOVER.md`).
- `getPoolSnapshotUsdAndPools` do jackpot é usado apenas como snapshot analytics
  (`lockedUsdValue`); o payout é calculado em tokens nativos da pool, não em USD.
- Nenhuma decisão de solvência depende de preço externo.

## Slippage

- `WORKERS/relayer/src/utils/quote-validation.ts`: padrão 100 bps, teto 300 bps,
  validação de `minAmountOut`, deadline e provider allowlist (C16).
- `executor.ts` aplica `minWithSlippage` com o mesmo piso inteiro usado pelos
  builders; rota explícita sem deadline é rejeitada.
- O usuário assina o calldata com `minAmountOut` e deadline no contrato; o
  agregador não pode alterar o limite após a assinatura.

## Conclusão

Não há caminho reentrante identificado nas superfícies de valor, nem decisão de
payout dependente de oráculo manipulável. Slippage é limitada em duas camadas
(relayer e contrato). Riscos residuais: providers de preço outside da allowlist
são rejeitados, e a janela de 8 blocos do jackpot depende de não-colusão de 8
produtores (ver `JACKPOT_RANDOMNESS_POLICY.md`).
