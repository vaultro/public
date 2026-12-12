# Vaultro Public

> English below — Português abaixo.

## English

This repository contains Vaultro's **open layer**: auditable security and
privacy code, public SDK types and general documentation.

The core — gasless/intents engines, fee policy, card provisioning protocol and
the rest of our differentiators — stays in a private repository and is **not**
published here.

### What you can contribute

- Security/privacy code (Argon2id, AES, HD derivation, recovery, import/export).
- Vaultro Card primitives (`keycard/apdu`, `tlv`, `aes-ccm`, `certificate`,
  `application-info`) — see `docs/CARTAO.md`.
- UI guards (Trusted Types, anti-phishing, idle lock, etc.).
- SDK types (`packages/sdk`) and usage documentation.
- New translations and languages (`packages/i18n`), plus reviews of the 12
  languages already included.
- Fixes and improvements to the modules present in this repository.

### What you cannot contribute

Any code that imports or implements:

- `src/engine/**` (gasless, intents, fee calculator, card engines);
- `frontend-gas-policy`, `smart-gas-learner`, `gasless-fee`, `fee-snapshot`;
- `keycard/client.ts` and `keycard/secure-channel.ts` (provisioning and secure channel);
- `WORKERS/relayer/**` or intent admission logic;
- deploy scripts, `.env`, `.dev.vars`, keys or secrets.

CI fails automatically if a Pull Request violates any of these rules. Approved
changes are applied to the product by the Vaultro team in the private
repository. `contracts/` and `docs/CONTRATOS.md` are protected by CODEOWNERS and
cannot be changed by external contributions. Publication is performed by the
maintainer via `public:sync`; CODEOWNERS applies to Pull Requests. Some mirrored
modules import helpers from the private core — the purpose here is auditability,
not building this mirror (except `contracts/`, which is buildable).

### Reporting vulnerabilities

**Do not open public Issues for security flaws.** Report privately to
`security@vaultro.com.br`, following the policy in `SECURITY.md`. Issues are for
suggestions and fixes to code that is already open.

### Support (optional)

If Vaultro has been useful to you and you want to support development, send a
donation to the address below. It is valid on every supported EVM network:
Ethereum, Base, Optimism, Arbitrum, Polygon, BSC and Avalanche.

`0x184b3f4296C98dB52aB00A00aE706e996a057443`

We accept the native asset of each chain and common stablecoins (USDC, USDT,
DAI). Other tokens may arrive but are not converted or accounted for. There is
no subscription, contract or reward attached: donations are voluntary and the
product does not depend on them.

Never send a seed phrase, private key or PIN to this address, and confirm the
address only in this README — never in a direct message.

### License

The open layer is distributed under Apache-2.0. The private core is not
licensed publicly.

---

## Português

Este repositório contém a camada **aberta** da Vaultro: código de segurança e
privacidade que pode ser auditado, tipos do SDK e documentação geral.

O núcleo (engines de gasless/intents, política de taxas, protocolo do cartão e
demais diferenciais) permanece em repositório privado e **não** é publicado aqui.

### O que pode ser contribuído

- Código de segurança/privacidade (Argon2id, AES, derivação HD, recovery, import/export).
- Primitivas do Vaultro Card (`keycard/apdu`, `tlv`, `aes-ccm`, `certificate`,
  `application-info`) — veja `docs/CARTAO.md`.
- Guardas de UI (Trusted Types, anti-phishing, idle lock, etc.).
- Tipos do SDK (`packages/sdk`) e documentação de uso.
- Novas traduções e idiomas (`packages/i18n`), além da revisão dos textos nos
  12 idiomas já incluídos.
- Correções e melhorias nos módulos presentes neste repositório.

### O que NÃO pode ser contribuído

Qualquer código que importe ou implemente:

- `src/engine/**` (gasless, intents, fee calculator, card engines);
- `frontend-gas-policy`, `smart-gas-learner`, `gasless-fee`, `fee-snapshot`;
- `keycard/client.ts` e `keycard/secure-channel.ts` (provisionamento e canal seguro);
- `WORKERS/relayer/**` ou lógica de admissão de intents;
- scripts de deploy, `.env`, `.dev.vars`, chaves ou secrets.

O CI deste repositório falha automaticamente se um Pull Request violar alguma
dessas regras. A aplicação das mudanças aprovadas no produto é feita pela equipe
Vaultro no repositório privado. `contracts/` e `docs/CONTRATOS.md` têm CODEOWNERS
e não são alteráveis por contribuição externa. A publicação é feita pelo
mantenedor via `public:sync`; CODEOWNERS vale para Pull Requests. Alguns módulos
espelhados importam helpers do núcleo privado — o objetivo aqui é auditoria, não
compilar este espelho (exceto `contracts/`, que é compilável).

### Reportar vulnerabilidades

**Não abra Issues públicos para falhas de segurança.** Reporte privadamente
para `security@vaultro.com.br`, seguindo a política em `SECURITY.md`. Issues
são para sugestões e correções de código já aberto.

### Apoio ao projeto (opcional)

Se a Vaultro foi útil para você e quiser apoiar o desenvolvimento, envie uma
doação para o endereço abaixo. Ele é válido em todas as redes EVM suportadas:
Ethereum, Base, Optimism, Arbitrum, Polygon, BSC e Avalanche.

`0x184b3f4296C98dB52aB00A00aE706e996a057443`

Aceitamos o ativo nativo de cada rede e stablecoins comuns (USDC, USDT, DAI).
Outros tokens podem chegar, mas não são convertidos nem contabilizados.
Não há assinatura, contrato nem recompensa associada: a doação é voluntária e
o produto não depende dela.

Nunca envie seed phrase, chave privada ou PIN para este endereço, e confirme
o endereço apenas neste README — nunca por mensagem direta.

### Licença

A camada aberta é distribuída sob Apache-2.0. O núcleo privado não é licenciado
publicamente.
