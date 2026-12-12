# Armazenamento seguro mobile (F07)

## Regra

**Chaves e segredos nunca são gravados em claro via `Preferences`.** O
`storage-wrapper` é um adaptador de conveniência; o que ele grava em
`Preferences` (mobile), `chrome.storage.local` (extensão) ou IndexedDB (web) é
ciphertext ou metadados não sensíveis.

| Dado | Onde fica | Forma | Como é protegido |
| --- | --- | --- | --- |
| Vault (chaves secp256k1) | `vaultro_vault` via storage wrapper | AES-GCM ciphertext + IV | Chave derivada por Argon2id da senha, com HKDF e salt persistido apenas como metadado (`src/lib/storage-separation.ts`, `packages/crypto/src/wrapped-vault.ts`). |
| Configuração do usuário | `vaultro_config` | AES-GCM ciphertext | Subchave HKDF separada da usada pelo vault. |
| KEK / DEK | `CryptoKey` não exportável em memória/IndexedDB | `AES-KW` / `AES-GCM`, `extractable: false` | Nunca existem como bytes persistidos; o KEK é derivado da senha e zeroizado após uso. |
| Token de autenticação de notificações | `vaultro_notification_auth_token_v2` | envelope `{version, iv, ciphertext}` | AES-GCM com `CryptoKey` não exportável guardada em IndexedDB; o token legado em claro é removido na gravação. |
| Senha para desbloqueio biométrico (native) | Keychain (iOS) / Keystore (Android) via `capacitor-native-biometric` | credential do sistema | `NativeBiometric.verifyIdentity` exige biometria do dispositivo antes de `getCredentials`. |
| Senha para desbloqueio biométrico (web) | credencial WebAuthn + envelope AES-GCM em IndexedDB | `v3` com `mode: local | prf` | `navigator.credentials.get` com `credentialId` e RP fixo (`app.vaultro.com.br`); quando disponível, a chave é re-encapsulada com o PRF do autenticador e a chave local é apagada. |
| Salt Argon2, parâmetros, device id, flags de lock | storage wrapper | metadados | Não são segredos. |

## Device binding

- No mobile, as credenciais ficam no Keychain/Keystore do dispositivo; uma
  cópia da credencial em outro dispositivo não desbloqueia o vault porque a
  verificação biométrica acontece no hardware local.
- Na web, o credential ID é gerado pelo autenticador e o `rpId` é fixado no
  domínio canônico; o envelope só é descriptografado após uma asserção válida
  (`src/services/biometric-service.ts`).
- O vault continua cifrado mesmo se o storage for copiado: a senha (ou a
  asserção biométrica que a protege) não está no mesmo local.

## Verificação

```powershell
corepack pnpm exec vitest run tests/contract/mobile-secure-storage.test.ts
```

O guard varre os arquivos de storage e falha se aparecer um `storage.set`
com `mnemonic`, `privateKey`, `seed` ou `password` em texto.
