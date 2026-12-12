# Updates assinados (F05)

## Decisão por plataforma

| Plataforma | Política | Evidência |
| --- | --- | --- |
| Desktop (Electron) | **Sem auto-update.** Não há `autoUpdater` no `electron/main.cjs`: o usuário instala manualmente um instalador publicado e assinado (F06 depende de certificado externo). Não existe canal de substituição remota de código. | guard `signed-updates.test.ts` + `docs/ops/ELECTRON_HARDENING.md` |
| Mobile (Capacitor) | `CapacitorUpdater.autoUpdate = false`: o bundle é baixado e ativado somente após verificação, e a promoção é manual (`autoDeleteFailed: true`, `autoDeletePrevious: true`). | `capacitor.config.ts` |
| Web / extensão | Não há mecanismo de auto-atualização de código: o deploy é feito pelo pipeline com canário e rollback (H04). | `docs/ops/CANARY_AND_ROLLBACK.md` |

## Fluxo OTA verificado

1. `POST /api/update/check` no worker `download` lê `latest.json` no R2 e identifica a versão mais recente.
2. Se houver versão nova, o worker lê `mobile-v<versao>.zip`, calcula `sha256` com WebCrypto e assina o payload canônico:

   ```
   vaultro-ota:v1
   <channel>
   <version>
   <sha256>
   ```

   A assinatura é **ECDSA P-256 / SHA-256**, com a chave privada em
   `OTA_UPDATE_SIGNING_KEY` (Cloudflare Secret, nunca em `[vars]` ou no repositório).
3. A resposta contém `version`, `url` (URL de download assinada por HMAC com curta validade), `sha256`, `channel` e `signature`. Se a chave não estiver configurada, o worker responde `503` — **falha fechada**: nenhum update é oferecido.
4. O app verifica a assinatura com a chave pública fixada em
   `src/constants/ota-signing.ts` (`verifyOtaUpdate` em
   `src/lib/security/ota-update.ts`). Rejeita: campo ausente, canal diferente de
   `stable`, hash que não seja 64 hex, URL não-HTTPS, versão igual à atual ou
   assinatura inválida.
5. Somente após a verificação o app chama `CapacitorUpdater.download` com
   `checksum: sha256`. O plugin valida o conteúdo baixado antes de registrar o
   bundle. A ativação (`next`) acontece no restart seguinte; o bundle anterior é
   mantido para rollback manual.

## Rollback

- `autoDeletePrevious: true` mantém apenas o bundle anterior como caminho de
  rollback; `autoDeleteFailed: true` remove um bundle que falhou na verificação.
- Para voltar, o usuário seleciona o bundle anterior no plugin ou reinstala o
  APK/IPA publicado para a versão estável anterior.
- Se uma versão assinada se comportar mal, a correção é publicar uma versão nova
  assinada; não existe downgrade automático silencioso.

## Rotação da chave de assinatura

1. Gere um par P-256 fora do repositório.
2. Atualize o secret `OTA_UPDATE_SIGNING_KEY` no worker `download`.
3. Atualize `OTA_UPDATE_PUBLIC_KEY_BASE64` no app e publique uma versão nova.
4. Durante a janela de transição, assine os bundles com a chave antiga até que
   todos os clientes tenham recebido a chave pública nova.

O segredo nunca é impresso em logs, changelog ou documentação; a chave pública é
pública por definição.

## Testes

`tests/unit/ota-update.test.ts` cobre aceite válido, payload adulterado, canal
errado, hash malformado, URL insegura, assinatura de outra chave e ausência de
update. `tests/contract/signed-updates.test.ts` guarda o caminho de assinatura no
worker e de verificação no app.
