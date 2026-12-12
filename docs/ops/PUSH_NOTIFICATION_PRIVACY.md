# Push mobile — token, idioma e privacidade (F08)

## Opt-in

Nenhum token é registrado sem duas condições simultâneas:
`settings.notificationsEnabled = true` **e** `Notification.permission = granted`
(`getPermissionState()` usa `PushNotifications.checkPermissions()` no nativo).
`sync()` para o polling e limpa a assinatura de configuração quando qualquer uma
falta; `disable()` chama `/api/notifications/disable` no relayer.

## Validação e rotação do token

- O callback `registration` do plugin passa o valor por `normalizePushToken`:
  só aceita 32–512 caracteres de `[A-Za-z0-9._:~-]`, sem espaços, quebras de
  linha ou caracteres de controle. Um valor inválido é descartado e **não** é
  enviado ao relayer.
- `registrationError` zera `currentPushToken`, interrompendo qualquer reenvio.
- A rotação acontece quando o plugin emite um token diferente do atual: o
  evento `push-token-registered` dispara `resyncFromStore`, que atualiza
  `/api/notifications/preferences` (se o dispositivo já existe) ou refaz o
  registro assinado. Não há duplicação: a assinatura de configuração inclui o
  `pushToken`.
- O bearer token recebido do relayer é gravado apenas como ciphertext em um
  envelope AES-GCM com `CryptoKey` não exportável
  (`src/lib/notification-token-vault.ts`); o legado
  em claro é apagado na primeira gravação. Nenhum log imprime o token.

## Idioma

`resolveNotificationLanguage` normaliza `pt-BR → pt`, `zh-Hans → zh` etc. e
retorna `en` para idiomas fora dos 12 suportados. O idioma normalizado viaja no
registro, na atualização de preferências e na assinatura de configuração, então
uma mudança de idioma dispara resync sem depender de cache local.

## Deep links

Somente `vaultro://approve?...` e `vaultro://pay?...` são aceitos, com query
não vazia e sem caracteres de controle (`isAllowedNotificationDeepLink`). A
tela `usePopupDeepLinkRecovery` valida o host e os parâmetros antes de navegar;
qualquer outro esquema ou host é ignorado. Notificações com payload inválido não
abrem o app em telas de assinatura/pagamento.

## Privacidade

- Nenhum mnemônico, chave, seed ou assinatura é incluído no payload de push.
- O device id é um UUID local opaco; rotas do relayer exigem o bearer token e
  assinatura EIP-191 no registro.
- O conteúdo das notificações é o mesmo já existente no histórico do usuário
  (título, corpo, categoria e tx hash), não um canal paralelo de dados.

## Verificação

```powershell
corepack pnpm exec vitest run tests/unit/push-token-policy.test.ts tests/contract/push-privacy.test.ts
```
