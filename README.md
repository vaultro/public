# Vaultro Public

Este repositório contém a camada **aberta** da Vaultro: código de segurança e
privacidade que pode ser auditado, tipos do SDK e documentação geral.

O núcleo (engines de gasless/intents, política de taxas, protocolo do cartão e
demais diferenciais) permanece em repositório privado e **não** é publicado aqui.

## O que pode ser contribuído

- Código de segurança/privacidade (Argon2id, AES, derivação HD, recovery, import/export).
- Primitivas do Vaultro Card (`keycard/apdu`, `tlv`, `aes-ccm`, `certificate`, `application-info`) — veja `docs/CARTAO.md`.
- Guardas de UI (Trusted Types, anti-phishing, idle lock, etc.).
- Tipos do SDK (`packages/sdk`) e documentação de uso.
- Novas traduções e idiomas (`packages/i18n`), além da revisão dos textos nos 12 idiomas já incluídos.
- Correções e melhorias nos módulos presentes neste repositório.

## O que NÃO pode ser contribuído

Qualquer código que importe ou implemente:

- `src/engine/**` (gasless, intents, fee calculator, card engines);
- `frontend-gas-policy`, `smart-gas-learner`, `gasless-fee`, `fee-snapshot`;
- `keycard/client.ts` e `keycard/secure-channel.ts` (provisionamento e canal seguro);
- `WORKERS/relayer/**` ou lógica de admissão de intents;
- scripts de deploy, `.env`, `.dev.vars`, chaves ou secrets.

O CI deste repositório falha automaticamente se um Pull Request violar
alguma dessas regras. A aplicação das mudanças aprovadas no produto é feita
pela equipe Vaultro no repositório privado. `contracts/` e `docs/CONTRATOS.md`
têm CODEOWNERS e não são alteráveis por contribuição externa. A publicação é
feita pelo mantenedor via `public:sync`; CODEOWNERS vale para Pull Requests.
Alguns módulos espelhados importam helpers do núcleo privado — o objetivo aqui é
auditoria, não compilar este espelho (exceto `contracts/`, que é compilável).

## Reportar vulnerabilidades

**Não abra Issues públicos para falhas de segurança.** Reporte privadamente
para `security@vaultro.com.br`, seguindo a política em `SECURITY.md`. Issues
são para sugestões e correções de código já aberto.

## Apoio ao projeto (opcional)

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

## Licença

A camada aberta é distribuída sob Apache-2.0. O núcleo privado não é licenciado
publicamente.
