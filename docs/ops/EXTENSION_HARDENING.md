# Extensão MV3 — menor privilégio, mensagens e CSP (F02/F03)

A fonte da verdade é `extension-manifest.json`; `dist-extension/manifest.json` é
gerado por `pnpm build:extension`. O guard `tests/contract/extension-hardening.test.ts`
falha se o manifesto voltar a pedir permissões amplas.

## Permissões declaradas

| Entrada | Por que é necessária | O que **não** faz |
| --- | --- | --- |
| `storage` | Guarda o vault criptografado, configurações e o estado de lock. O nonce de mensagens **não** vive aqui (ver abaixo). | Não usa `chrome.storage.sync`: `zero-sharing-policy.ts` bloqueia essa API. |
| `alarms` | Auto-lock em background quando a aba/popup é fechada ou suspensa. | Não acorda a extensão para concentradores de uso nem analytics. |
| `content_scripts` em `http://*/*` e `https://*/*` | Dois scripts: `content.js` no mundo isolado (ponte com o background) e `injected.js` com `world: "MAIN"` (publica `window.ethereum` e o evento EIP-6963). O content script verifica `isVaultroProviderInstalled()` antes do fallback, evitando dupla injeção. | `all_frames: false`: frames incorporados não recebem o provider. Nenhum segredo do background é exposto ao mundo da página. |
| `web_accessible_resources` = `injected.js` | Usado apenas como fallback para browsers que ignoram `world: "MAIN"`, com `use_dynamic_url: true` para reduzir fingerprinting. | Nenhum outro recurso da extensão é exposto. O fallback usa `onerror` para não falhar silenciosamente. |
| `minimum_chrome_version: 120` e `browser_specific_settings.gecko.id` | Pisos de compatibilidade e ID estável para Firefox MV3. O build Firefox troca o manifesto pelo variante sem `world` (`scripts/use-firefox-manifest.ts`). | Não promete suporte a MV2 nem a browsers sem service worker. |
| `host_permissions` = `https://vaultro.com.br/*` e `https://*.vaultro.com.br/*` | Todo tráfego de RPC, preço, histórico, token, download, recovery e update sai pelos workers do domínio Vaultro (`ENV.URLS` em `src/constants/env.ts`). | Não há permissão para explorers, Binance, CoinGecko, 0x/1inch/Paraswap/LI, Infura ou Alchemy: essas URLs são apenas links/ícones ou chamadas feitas dentro dos workers, não pelo contexto da extensão. |
| `externally_connectable` | **Removido.** Nenhuma página web se comunica com a extensão por `chrome.runtime.sendMessage`/`connect`; o popup e o content script usam mensageria interna. Remover elimina o canal no qual um site poderia tentar falar direto com o background. | Não abre sessão entre sites e a extensão. |

`unlimitedStorage` foi removido: o volume gravado em `chrome.storage.local` é pequeno
(vault cifrado, configurações, device id e flags de lock). Histórico, intents e
eventos vivem nos bancos D1 dos workers, não no storage da extensão.

## Autenticação de mensagens internas (sem HMAC em storage)

`src/lib/message-auth.ts` **remove** a antiga chave HMAC em texto claro
(`vaultro_extension_secret`) na instalação/atualização. Ela não criava fronteira
de confiança: qualquer contexto interno da extensão podia ler o segredo, e ele
ficava em repouso em `chrome.storage.local`.

A autenticação real é feita em `src/background/index.ts` em quatro camadas:

1. `sender.id === chrome.runtime.id` — páginas web não alcançam o background;
2. `validateSenderForType` (`src/background/message-schemas.ts`) — exige tab
   `http(s)` para mensagens do content script e `popup.html` para as do popup;
   a URL observada vem de `sender.tab.url`/`sender.url`, nunca do payload;
3. schema Zod estrito por tipo de mensagem (`GET_STATE`, `RPC_REQUEST`,
   `USER_ACTIVITY`, `UNLOCK_WALLET`, `LOCK_WALLET`) — UUID v4, timestamp e
   parâmetros JSON-safe;
4. nonce de replay em `chrome.storage.session` (`vaultro_message_nonces`),
   claim atômico com janela de 60 s e teto de 500 ids. `storage.session` sobrevive
   à suspensão do service worker; um `Set` em memória é apenas último recurso.

`createAuthenticatedMessage` ainda gera ids imprevisíveis para o rastreador de
atividade do popup, mas não assina nada: a identidade do remetente é a prova.

## Handlers expostos ao content script

O background aceita apenas dois tipos de mensagem vindos do content script:

- `GET_STATE` — devolve `chainId` hex allowlistado e `isLocked`, lidos do store
  persistido sem confiar na forma do payload;
- `RPC_REQUEST` — valida método e chain contra a política em
  `src/lib/security/provider-request-policy.ts`. O conjunto de leitura é
  derivado de `RPC_READ_METHODS` (`@vaultro/shared/rpc-config`), com
  `wallet_getPermissions` como única exceção local. Writes (por exemplo
  `eth_sendRawTransaction`) e `eth_sign`/`personal_sign`/`eth_signTypedData*`
  são bloqueados. Sessões dApp estão desativadas: só `eth_chainId`,
  `net_version` e `wallet_getPermissions` são respondidos localmente; qualquer
  outro método recebe `4200 VAULTRO_DAPP_REQUESTS_DISABLED`.

`USER_ACTIVITY`, `UNLOCK_WALLET` e `LOCK_WALLET` são aceitos somente do popup.
Qualquer mensagem malformada, de remetente inesperado ou repetida é negada.

## Ponte com a página

O content script roda no mundo isolado. A publicação do provider usa
`web_accessible_resources` com `injected.js`, referenciado por uma URL estável e
passado por Trusted Types (`src/lib/security/trusted-types.ts`). O nonce de
ponte (`data-vaultro-nonce`, em `src/content/provider-hardening.ts`) é publicado
no DOM por quem inicializa primeiro, e toda mensagem `postMessage` precisa
trazer: `event.source === window`, `event.origin === window.location.origin`,
o nonce correto e um id imprevisível. A URL de destino é sempre a origem
observada do documento, nunca um valor do payload da página.

## CSP única das páginas da extensão

Há **uma única** política, em `content_security_policy.extension_pages` no
manifesto-fonte (replicada no artefato gerado). Não há CSP por página nem
diretivas conflitantes:

```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval';
object-src 'none';
base-uri 'self';
form-action 'none';
frame-ancestors 'none';
connect-src 'self' https://vaultro.com.br https://*.vaultro.com.br;
img-src 'self' data: https:;
style-src 'self' 'unsafe-inline';
font-src 'self' data:;
```

- `default-src 'self'` é o fallback: qualquer diretiva não listada não pode carregar
  conteúdo remoto.
- `'wasm-unsafe-eval'` é a única exceção de execução. Ela é necessária porque
  `src/lib/crypto/crypto-worker-client.ts` usa `hash-wasm` para Argon2id; sem ela o unlock quebra. O pacote `@vaultro/crypto` recebe o runner por injeção.
  Não há `'unsafe-eval'`, `eval()` ou `new Function()` no código da extensão.
- `object-src 'none'`, `base-uri 'self'`, `form-action 'none'` e
  `frame-ancestors 'none'` bloqueiam plugins, base-tag hijacking, exfiltração por
  formulário e clickjacking.
- `connect-src` limita `fetch`/XHR/WebSocket aos workers Vaultro. Ícones de tokens
  vêm de domínios de terceiros, por isso `img-src` permite HTTPS, mas imagens não
  podem executar código.
- `style-src 'unsafe-inline'` é necessário para os estilos dinâmicos usados pela UI
  e por bibliotecas de animação; estilos não são vetor de execução de script.

## Verificação

```powershell
corepack pnpm build:extension
corepack pnpm exec vitest run tests/contract/extension-hardening.test.ts
```

O guard valida o manifesto-fonte. Para conferir o artefato publicado, compare
`dist-extension/manifest.json` com `extension-manifest.json` após o build.
