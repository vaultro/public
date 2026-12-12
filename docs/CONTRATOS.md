# Contratos Vaultro — Sepolia

**Rede:** Sepolia (chain `11155111`). **Mainnet:** bloqueada — nenhum contrato Vaultro implantado em mainnet.

Este documento é gerado automaticamente pelo `public:sync` a partir do registro de deploy privado. A fonte canônica é o código **verificado no explorador**; alterações reais exigem novo deploy/upgrade feito pelos mantenedores.

| Contrato | Proxy | Implementação | Verificação |
| --- | --- | --- | --- |
| registry | `0x4947786E55d7E7aeFd987A26fb9CB892f7ac0d30` | `0x9B5220Be226719A06304a8ada544e6dbbFb28d6e` | [explorer](https://sepolia.etherscan.io/address/0x4947786E55d7E7aeFd987A26fb9CB892f7ac0d30#code) |
| fee | `0xC056cE93D01a49A89674Cce9CC6Ff6Cc0734e7b8` | `0xA55eDD778e985960e7D995a22b1D4e15345EA87C` | [explorer](https://sepolia.etherscan.io/address/0xC056cE93D01a49A89674Cce9CC6Ff6Cc0734e7b8#code) |
| router | `0x38948e455e8cA792Aab96C90f9a446Dff4cF7398` | `0xB694FB12c6cD27947efb0A9E3D30C712f2A0339E` | [explorer](https://sepolia.etherscan.io/address/0x38948e455e8cA792Aab96C90f9a446Dff4cF7398#code) |
| recovery | `0x2e9469a191559ea8cC08718c808E36aA7ac23Db5` | `0xE38c5AC21B0EF3E97141176195FD8F6f0584F273` | [explorer](https://sepolia.etherscan.io/address/0x2e9469a191559ea8cC08718c808E36aA7ac23Db5#code) |
| settler | `0x27a6E3D00441bb74ccD64E55C033A90bBF72d464` | `0xd2541176b814F1159f60466AB733Defe66EF5aC5` | [explorer](https://sepolia.etherscan.io/address/0x27a6E3D00441bb74ccD64E55C033A90bBF72d464#code) |
| jackpot | `0x86cC73539B4c561A0082c4174DF5dd6E3d2A0184` | `0xe9B8a164e479E0251fe669DcaF985Db294cBa144` | [explorer](https://sepolia.etherscan.io/address/0x86cC73539B4c561A0082c4174DF5dd6E3d2A0184#code) |

## Contratos sem proxy

| Contrato | Endereço | Verificação |
| --- | --- | --- |
| permit | `0x33093f89b03d7C85037D61306946Db3555719490` | [explorer](https://sepolia.etherscan.io/address/0x33093f89b03d7C85037D61306946Db3555719490#code) |
| rebalancer | `0xdAac78e4f2dD96F3051EEfC3a896EAD786e9bFC1` | [explorer](https://sepolia.etherscan.io/address/0xdAac78e4f2dD96F3051EEfC3a896EAD786e9bFC1#code) |
| delegate | `0xF8bA83b19067a86d1bB6C562fEbF3a2DE17628d7` | [explorer](https://sepolia.etherscan.io/address/0xF8bA83b19067a86d1bB6C562fEbF3a2DE17628d7#code) |

## Auditoria e compilação

A pasta `contracts/` contém uma cópia gerada das fontes Solidity, da configuração do Hardhat e das dependências fixadas. Para compilar localmente:

```bash
cd contracts
corepack pnpm install --frozen-lockfile
corepack pnpm exec hardhat compile
```

Não há chaves, salt nem scripts de deploy nesta camada. Mudanças em contratos não acontecem por PR neste repositório.
