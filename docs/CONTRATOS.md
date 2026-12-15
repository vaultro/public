# Contratos Vaultro — Sepolia

**Rede documentada:** Sepolia (chain `11155111`). Este arquivo não declara o estado atual de implantação nas outras redes.

Este documento é gerado automaticamente pelo `public:sync` a partir do registro de deploy privado. A fonte canônica é o código **verificado no explorador**; alterações reais exigem novo deploy/upgrade feito pelos mantenedores.

| Contrato | Proxy | Implementação | Verificação |
| --- | --- | --- | --- |
| registry | `0xdAD0CB1e3927b202f8d2321014622108B62F04e3` | `0x20d2dbB5e2174D8a464E36eBFf5579cF303D05ec` | [explorer](https://sepolia.etherscan.io/address/0xdAD0CB1e3927b202f8d2321014622108B62F04e3#code) |
| fee | `0x61D646bc0032Fe0b7518c9dBc252b2eE89094713` | `0x82357552213868e79D641A18480Ef4FdE51003c5` | [explorer](https://sepolia.etherscan.io/address/0x61D646bc0032Fe0b7518c9dBc252b2eE89094713#code) |
| router | `0xEf1A2835a5428bbB0565960084A2594DB948c3Fb` | `0x8e9468155710b51C848E0D55F080152Ae9aD8d4C` | [explorer](https://sepolia.etherscan.io/address/0xEf1A2835a5428bbB0565960084A2594DB948c3Fb#code) |
| recovery | `0x833aF8F4690676dB2E0aeFD6654B4EF29E764b2B` | `0x8E77824a12e26E9967Adcb915988BA91bEaDb5eE` | [explorer](https://sepolia.etherscan.io/address/0x833aF8F4690676dB2E0aeFD6654B4EF29E764b2B#code) |
| settler | `0xdb7Cf537AAb3fCD418F3B7BEC593e80b7F5F56B7` | `0xa4677F259AE06024DA13b04B95e455a85ea533Dd` | [explorer](https://sepolia.etherscan.io/address/0xdb7Cf537AAb3fCD418F3B7BEC593e80b7F5F56B7#code) |
| jackpot | `0x656494fAcA5e2D91043703962beb8D3E074CC3C6` | `0x044a47EcE0681E71273ECae2e5ca9634A53234aB` | [explorer](https://sepolia.etherscan.io/address/0x656494fAcA5e2D91043703962beb8D3E074CC3C6#code) |

## Contratos sem proxy

| Contrato | Endereço | Verificação |
| --- | --- | --- |
| permit | `0x9455836697F4DBfFd8F1579004834213D1d6d3a6` | [explorer](https://sepolia.etherscan.io/address/0x9455836697F4DBfFd8F1579004834213D1d6d3a6#code) |
| rebalancer | `0x849aEc02a9115B6e9FF9a239a9988320c5585460` | [explorer](https://sepolia.etherscan.io/address/0x849aEc02a9115B6e9FF9a239a9988320c5585460#code) |
| delegate | `0x396cF2c55aDc2103E4bfcbfe76730ebB503C7463` | [explorer](https://sepolia.etherscan.io/address/0x396cF2c55aDc2103E4bfcbfe76730ebB503C7463#code) |

## Auditoria e compilação

A pasta `contracts/` contém uma cópia gerada das fontes Solidity, da configuração do Hardhat e das dependências fixadas. Para compilar localmente:

```bash
cd contracts
corepack pnpm install --frozen-lockfile
corepack pnpm exec hardhat compile
```

Não há chaves, salt nem scripts de deploy nesta camada. Mudanças em contratos não acontecem por PR neste repositório.
