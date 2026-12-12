# Retenção de dados e PII (B06)

Contrato operacional de minimização, retenção e resposta a titulares de dados.
Vale para os 7 bancos D1, KV, R2, Durable Objects, backups e logs.

## 1. Princípios

1. **Minimização por padrão.** O servidor só recebe o dado necessário para a
   operação. IP é usado em memória para rate limit e não é mais persistido no
   analytics. Chaves privadas, shares e data keys nunca chegam ao servidor.
2. **Finalidade explícita.** Cada tabela abaixo tem uma finalidade e um prazo.
   Não existe retenção "para sempre" por conveniência.
3. **Sem KYC, sem venda de dados e sem custódia.** O produto é self-custodial,
   permissionless e global. Endereços de carteira são dados pseudônimos e
   públicos na chain; ainda assim, são tratados como dados pessoais quando
   vinculados a um dispositivo, e-mail ou comerciante.
4. **Dado on-chain é imutável.** Transações, aprovações e eventos já gravados na
   blockchain não podem ser apagados pela Vaultro. O DSAR cobre apenas os dados
   que a Vaultro controla fora da chain.
5. **Retenção é código.** As janelas vivem em
   `WORKERS/relayer/src/utils/retention-policy.ts` e são aplicadas pelo cron
   diário do relayer às 03:07 UTC. Alterar um prazo exige code review, migration
   (quando houver índice novo) e atualização deste documento.

## 2. Data map

### 2.1 Cliente (dispositivo do usuário)

| Dado | Onde fica | Finalidade | Retenção |
| --- | --- | --- | --- |
| Seed/private key | Memória e storage criptografado local | Assinar transações | Enquanto a wallet existir no dispositivo |
| Shares de recovery | Guardian kits (fora do servidor) | Recuperação 4/6 | Enquanto o usuário mantiver os kits |
| Data key do recovery | Shares Shamir | Descriptografar `sealedSeed` | Enquanto o recovery existir |
| PIN/senha local | Hash local (Argon2/PBKDF2 conforme plataforma) | Desbloqueio | Enquanto a wallet existir |
| Notification auth token | Storage local cifrado (AES-GCM, chave non-extractable em IndexedDB) | Autenticar o dispositivo no relayer | Até revogar/desinstalar |
| Preferências e cache | Storage local | UX | Até limpar dados do app |

O servidor **não** recebe seed, private key, data key, shares ou PIN. O
`sealedSeed` que chega ao relayer é o envelope AES-256-GCM produzido no cliente
(`src/utils/recovery-crypto.ts`); a data key é dividida por Shamir e entregue aos
guardiões.

### 2.2 Relayer D1 (`vaultro-relayer`)

| Tabela | Dado | Finalidade | Retenção |
| --- | --- | --- | --- |
| `balances`, `contract_code`, `nonces` | Cache de chain | Performance | Cache operacional; recriado sob demanda |
| `calls`, `request_stats` | Telemetria por método/chain | Operação e capacidade | Sem PII; rolling operacional |
| `intents` | Endereço, tipo, status, tx hash | Auditoria de execução e finality | 365 dias para `FINALIZED`/`FAILED`/`CANCELLED`; pendentes ficam até resolver |
| `approvals` | Endereço do guardião + assinatura | Agregar aprovações de recovery | 90 dias (timelock 24h + reveal 48h) |
| `recovery_configs` | `sealedSeed` cifrado + guardiões | Recuperação | Enquanto o recovery estiver configurado; removido em pedido do titular |
| `recovery_action_idempotency` | Resposta idempotente | Evitar replay | TTL do endpoint (minutos/horas) |
| `recovery_action_claims` | Claim temporário | Evitar corrida | TTL do claim |
| `recovery_reveal_guard` | Contador de falhas | Anti-brute-force | Enquanto a conta tiver recovery |
| `recovery_ready_watch` | Endereço + chain | Notificar recovery pronto | Até expirar/resolver |
| `security_audit_log` | Ator, ação, outcome, IP, User-Agent, metadata, before/after | Segurança e investigação | Evento 365 dias; IP/UA/metadata removidos em 90 dias; negações de rota em 30 dias. Eventos são append-only e encadeados por SHA-256; ao expirar, viram tombstones sem PII |
| `security_audit_chain` | Cabeça da cadeia (`sequence`, `lastHash`) | Prova de integridade | Permanente; uma linha |
| `security_audit_tombstones` | `sequence`, `prevHash`, `eventHash`, motivo | Prova de que a retenção removeu um sufixo sem quebrar a cadeia | Permanente; sem PII |
| `notification_devices` | `device_id`, `auth_token`, `push_token`, nome do device | Push e autenticação do device | Ativo até revogar; inativo >180 dias é apagado |
| `notification_subscriptions` | Endereço + preferências | Entrega por categoria | Apagado com o device/evento |
| `notification_events` | Endereço, título, corpo, payload | Inbox | 30 dias ou `expires_at` |
| `notification_deliveries` | Evento + device + leitura | Estado do inbox | Apagado com o evento/device |
| `notification_outbox` | Push token + retry | Entrega confiável | `delivered`/`dead` por 7 dias |
| `notification_receive_dedupe` | Endereço, tx hash | Evitar notificação duplicada | 90 dias |
| `notification_receive_watch_state` | Endereço + chain | Scan de recebimentos | Enquanto houver assinatura ativa |
| `admin_notification_wallets` | Endereço admin | Alertas operacionais | Enquanto o admin estiver ativo |
| `jackpot_notification_dedupe` | Chave de dedupe | Evitar push repetido | `expiresAt` |
| `refuel_alert_state` | Estado operacional | Evitar alerta repetido | Operacional |
| `refuel_daily_spend` | `chainId`, dia UTC, native gasto em refuel | Cap diário e investigação de drenagem | 90 dias; sem PII |
| `intent_reconciliation_events` | `intentHash`, `chainId`, `txHash`, tipo/severidade da divergência, status e blocos observados | Evidência de reorg/divergência após o estado terminal e base dos alertas | 365 dias; sem PII |
| `intent_reconciliation_daily` | `chainId`, dia UTC, contadores de runs/divergências/corrigidos/erros | Relatório diário e tendência operacional | 400 dias; sem PII |
| `observed_fee_tokens`, `gasless_fee_token_policy` | Token/chain/status | Política de fee | Operacional; sem PII |
| `idempotency_keys` | Chave + resposta | Replay de API | TTL (`expires_at`) |

### 2.3 Registry D1 (`vaultro-registry`)

| Tabela | Dado | Finalidade | Retenção |
| --- | --- | --- | --- |
| `merchants` | Endereço, nome/logo da loja, categoria | Perfil público do comerciante | Enquanto a loja existir; removido em pedido de exclusão |
| `merchant_handles` | Handle público | Resolver pagamento | Apagado em cascata com o merchant |
| `merchant_invoices` | Valores, status, `payer_address`, tx hash | Cobrança e conciliação | Registro comercial; 5 anos ou obrigação legal aplicável |

`store_name`, `store_logo` e `payer_address` são públicos por natureza (perfil e
chain). Não há e-mail, documento, telefone ou dado de cartão.

### 2.4 Download D1 (`vaultro-download`)

| Tabela | Dado | Finalidade | Retenção |
| --- | --- | --- | --- |
| `download_stats` | `platform`, `timestamp` | Contagem agregada de downloads | 30 dias |

O IP é usado apenas em memória para rate limit. A coluna `ip` foi removida pela
migration `0003_download_stats_privacy.sql`; o worker não grava mais nenhum
identificador de cliente.

### 2.5 History D1 (`vaultro-history`)

A tabela legada `history_cache` foi removida em 22/11/2026
(`0002_drop_legacy_history_cache.sql`). O worker usa o Workers Cache API com TTL
de 60 segundos; não há persistência de histórico de endereços no D1.

### 2.6 RPC, Token e Status D1

| Banco | Dado | Retenção |
| --- | --- | --- |
| `vaultro-rpc` | Cache de blocos/receipts/balances, nonces, stats por método | Cleanup diário: stats e caches antigos; sem PII |
| `vaultro-token` | Metadados de token + analytics agregado | Tokens não verificados e analytics >30 dias são apagados |
| `vaultro-status` | Checks de serviço e uptime | Checks 91 dias; rollup diário 90 dias |

### 2.7 KV, R2 e Durable Objects

| Store | Dado | Retenção |
| --- | --- | --- |
| KV `API_KEY_USAGE` | Hash do key, rota, contagem, último uso | 90 dias (`expirationTtl`) |
| KV `APP_CONFIG_KV` | Configuração operacional | Sem PII |
| R2 `vaultro-releases` | Binários públicos | Enquanto a release estiver publicada |
| R2 `vaultro-backups` | Dumps D1/KV + manifest | Diário 30 dias; semanal 90 dias |
| DO `NonceSequencer` | Nonce por sender | Estado operacional; sem seed/share/private key/data key |
| DO `RequestNonceStore` | Nonce de request | TTL curto; sem PII |

## 3. Janelas de retenção (fonte única)

| Constante | Janela | Aplicação |
| --- | --- | --- |
| `NOTIFICATION_EVENT_RETENTION_DAYS` | 30 dias | Eventos e deliveries/outbox associados |
| `NOTIFICATION_DEDUPE_RETENTION_DAYS` | 90 dias | `notification_receive_dedupe` |
| `NOTIFICATION_OUTBOX_RETENTION_DAYS` | 7 dias | Outbox entregue/morto |
| `INACTIVE_NOTIFICATION_DEVICE_RETENTION_DAYS` | 180 dias | Device inativo + tokens/subscriptions |
| `SECURITY_AUDIT_RETENTION_DAYS` | 365 dias | Evento de auditoria completo |
| `SECURITY_AUDIT_PII_RETENTION_DAYS` | 90 dias | IP/User-Agent/metadata |
| `SECURITY_AUDIT_DENIED_ACCESS_RETENTION_DAYS` | 30 dias | `protected_route_access`/`internal_route_access` negados |
| `TERMINAL_INTENT_RETENTION_DAYS` | 365 dias | Intents terminais |
| `RECOVERY_APPROVAL_RETENTION_DAYS` | 90 dias | Approvals de guardião |
| `REFUEL_SPEND_RETENTION_DAYS` | 90 dias | Contadores `refuel_daily_spend` |
| `INTENT_RECONCILIATION_EVENT_RETENTION_DAYS` | 365 dias | `intent_reconciliation_events` |
| `INTENT_RECONCILIATION_DAILY_RETENTION_DAYS` | 400 dias | `intent_reconciliation_daily` |

O cron `[Cron][Retention]` roda às 03:07 UTC e registra os contadores
`notificationEventsDeleted`, `inactiveDevicesDeleted`, `terminalIntentsDeleted`,
`staleApprovalsDeleted`, `auditDeniedDeleted`, `auditExpiredDeleted`,
`auditPiiScrubbed`, `refuelSpendDeleted`, `reconciliationEventsDeleted` e
`reconciliationDailyDeleted`. Falha vira `cronErrors` e entra no alerta
operacional.

O primeiro run após o deploy pode ter dezenas de milhares de linhas legadas. Por
isso as operações de escrita são divididas em chunks de 10.000 linhas, no
máximo 6 chunks por operação por dia (`RETENTION_CHUNK_ROWS` /
`RETENTION_MAX_CHUNKS` em `storage-cf.ts`). Um chunk de eventos apaga outbox +
deliveries + evento na mesma transação; se o cron for interrompido, o próximo
run continua do ponto em que parou sem deixar evento órfão.

### 3.1 Cadeia de auditoria (C12)

`security_audit_log` é append-only. Cada evento tem `eventId`, `sequence`,
`prevHash` e `eventHash` (SHA-256 canônico de `eventId/sequence/prevHash/actor/
role/action/target/outcome/before/after/createdAt`). `ip`, `userAgent` e
`metadataJson` ficam fora do hash de propósito: o scrub de 90 dias não pode
invalidar a cadeia.

- Um trigger rejeita `INSERT` sem hash e rejeita `UPDATE`/`DELETE` enquanto o
  gate `security_audit_retention_gate.allow = 0`.
- A retenção abre o gate, copia os hashes das linhas que serão apagadas para
  `security_audit_tombstones`, apaga as linhas e fecha o gate no mesmo batch.
- A verificação `GET /admin/audit/verify` recalcula os hashes vivos, percorre as
  pontes de tombstones e compara o tip com `security_audit_chain` (default 5.000
  linhas, máximo 20.000).
- Exportação: `GET /admin/audit/export?format=json|csv&limit=1000`, sempre
  paginada por cursor e auditada como `admin_audit_export`.

Nunca edite `security_audit_log` diretamente em produção. Para uma remoção
legal/DSAR, use o fluxo da seção 4.3.

## 4. DSAR (acesso, exportação e exclusão)

Além do canal manual, o relayer expõe `POST /api/privacy/export` e
`POST /api/privacy/delete`. O titular prova controle do endereço com um
`personal_sign` sobre `Vaultro DSAR\n<action>\n<address>\n<nonce>\n<expiresAt>`,
com validade máxima de 15 minutos e rate limit de 12/min por IP. A exportação
devolve JSON com as 8 tabelas de titular; a exclusão roda as mesmas ordens
SQL desta seção em um único `db.batch`, e ambas gravam `dsar_export` /
`dsar_delete` na auditoria encadeada. Nenhuma rota recebe seed, senha ou ZIP.

Canal oficial: `security@vaultro.com.br` (o alias `privacy@` ainda não existe;
pedidos de privacidade são triados no mesmo canal). Prazo: confirmação em até
72h e resposta em até 30 dias corridos.

### 4.1 Verificação

- **Wallet:** assinatura `personal_sign` de uma mensagem com nonce e timestamp,
  feita pelo endereço titular. Isso prova controle da wallet sem pedir seed.
- **Comerciante:** assinatura do endereço `merchants.address` ou do handle
  verificado.
- **Device de notificação:** `device_id` + `auth_token` já autenticam o device;
  não é necessário expor o token no pedido.
- Não há e-mail, documento ou telefone armazenado; não invente um KYC para DSAR.

### 4.2 Exportação

Execute as consultas abaixo no D1 indicado e entregue apenas as linhas do
endereço verificado. Formate JSON/CSV e envie por canal autenticado. Não inclua
`sealedSeed` bruto, `auth_token`, `push_token` ou assinaturas no export; esses
campos são segredo operacional, não dado de titular.

```sql
-- relayer
SELECT * FROM notification_subscriptions WHERE lower(address) = lower(?);
SELECT * FROM notification_events WHERE lower(address) = lower(?);
SELECT * FROM notification_receive_dedupe WHERE lower(address) = lower(?);
SELECT * FROM recovery_configs WHERE lower(account) = lower(?);
SELECT * FROM approvals WHERE lower(account) = lower(?);
SELECT * FROM intents WHERE lower(user) = lower(?);
SELECT * FROM recovery_ready_watch WHERE lower(account) = lower(?);
SELECT * FROM recovery_reveal_guard WHERE lower(account) = lower(?);

-- registry
SELECT * FROM merchants WHERE lower(address) = lower(?);
SELECT * FROM merchant_handles WHERE lower(address) = lower(?);
SELECT * FROM merchant_invoices WHERE lower(merchant_address) = lower(?);
```

### 4.3 Exclusão

Ordem recomendada (relayer): apagar dependências antes do pai. Use um batch por
endereço e registre o pedido em `security_audit_log` com `action =
'd sar_delete'` (sem IP/UA). A exclusão não remove dados on-chain.

```sql
-- relayer: eventos + deliveries + outbox
DELETE FROM notification_outbox
WHERE event_id IN (SELECT event_id FROM notification_events WHERE lower(address) = lower(?));
DELETE FROM notification_deliveries
WHERE event_id IN (SELECT event_id FROM notification_events WHERE lower(address) = lower(?));
DELETE FROM notification_events WHERE lower(address) = lower(?);

DELETE FROM notification_subscriptions WHERE lower(address) = lower(?);
DELETE FROM notification_receive_dedupe WHERE lower(address) = lower(?);
DELETE FROM notification_receive_watch_state WHERE lower(address) = lower(?);

DELETE FROM approvals WHERE lower(account) = lower(?);
DELETE FROM recovery_configs WHERE lower(account) = lower(?);
DELETE FROM recovery_action_idempotency WHERE lower(account) = lower(?);
DELETE FROM recovery_reveal_guard WHERE lower(account) = lower(?);
DELETE FROM recovery_ready_watch WHERE lower(account) = lower(?);
DELETE FROM intents WHERE lower(user) = lower(?);
DELETE FROM notification_devices
WHERE device_id IN (
  SELECT device_id FROM notification_subscriptions WHERE lower(address) = lower(?)
);
```

`security_audit_log` é append-only: não faça `UPDATE` em `actor`, `target` ou
qualquer campo hasheado, porque isso quebraria a cadeia. Para atender a um
pedido de exclusão sem perder a prova de integridade, apague os eventos
correspondentes pelo mesmo caminho gateado da retenção e registre tombstones com
`reason = 'dsar_erasure'`:

```sql
-- 1. Abra o gate (uma transação curta; feche sempre no final)
UPDATE security_audit_retention_gate
SET allow = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = 1;

-- 2. Preserve os hashes antes de apagar
INSERT INTO security_audit_tombstones (sequence, eventHash, prevHash, reason)
SELECT sequence, eventHash, prevHash, 'dsar_erasure'
FROM security_audit_log
WHERE sequence IS NOT NULL
  AND (lower(actor) = lower(?) OR lower(target) = lower(?))
ON CONFLICT(sequence) DO NOTHING;

-- 3. Apague os eventos do titular
DELETE FROM security_audit_log
WHERE lower(actor) = lower(?) OR lower(target) = lower(?);

-- 4. Feche o gate mesmo se o passo anterior falhar
UPDATE security_audit_retention_gate
SET allow = 0, updatedAt = CURRENT_TIMESTAMP WHERE id = 1;
```

Se o gate ficar aberto por erro operacional, feche imediatamente com o passo 4.
A verificação (`GET /admin/audit/verify`) continua válida porque as pontes de
tombstones preservam `prevHash`/`eventHash`. Registre o pedido em um evento
separado com `action='dsar_delete'` e sem IP/User-Agent.

Registry: apagar `merchant_handles` e `merchants` em cascata remove o perfil e os
handles. `merchant_invoices` pode ser retido por obrigação fiscal/comercial; se
não houver obrigação, apague por `merchant_address`. Documente a decisão no
pedido.

### 4.4 Backups

A exclusão vale para o D1 online imediatamente. Backups diários expiram em 30
dias e semanais em 90 dias; portanto, um dado excluído deixa de existir nos
backups em até 90 dias. Não restaure um backup antigo por cima de uma exclusão
sem reaplicar o pedido.

## 5. Criptografia e controle de acesso

- **TLS** em todo tráfego público e service bindings dentro da Cloudflare.
- **D1/R2/KV** têm criptografia em repouso gerenciada pela Cloudflare.
- **`sealedSeed`** é AES-256-GCM no cliente, com AAD do endereço; a data key é
  Shamir-split e nunca é enviada ao relayer.
- **Notification auth token** é cifrado no cliente com chave non-extractable em
  IndexedDB; o servidor guarda o bearer para autenticar o device e o apaga 180
  dias após desativação.
- **Service API keys** são hash-only em `SERVICE_API_KEY_RECORDS`; o valor em
  claro só existe no secret do chamador.
- **Admin** usa password + TOTP + sessão `HttpOnly`/`Secure`/`SameSite=Strict` +
  rate limit + same-origin + auditoria; não há allowlist de IP/IdP por usuário.

## 6. Logs

`@vaultro/shared/logger` redige chaves sensíveis e PII antes do sink:
`password`, `secret`, `token`, `privateKey`, `mnemonic`, `seed`, `share`,
`dataKey`, `authorization`, `cookie`, `session`, `jwt`, `totp`, `signature`,
`email`, `phone`, `ip`, `username`, `fullName`, etc. O logger
também remove bearer/JWT e query secrets de strings e limita profundidade,
arrays e tamanho. `requestLogger` preserva todo `4xx/5xx` e amostra sucesso.

O `security_audit_log` é a exceção deliberada: ele guarda IP/User-Agent por até
90 dias para investigação, com acesso restrito ao admin e retenção automática.
Nunca copie esses campos para um log estruturado.

## 7. Validação e auditoria

```bash
# migrations e índices
pnpm db:migrations:check
pnpm db:query-plan

# suíte de retenção/PII
pnpm test:unit -- data-retention logger

# produção: contadores após a janela das 03:07 UTC
wrangler tail relayer --format json | rg 'Cron.\[Retention\]'
```

Consultas de verificação:

```sql
-- security audit: nada com IP/UA acima de 90 dias
SELECT COUNT(*) FROM security_audit_log
WHERE createdAt < datetime('now','-90 days')
  AND (ip IS NOT NULL OR userAgent IS NOT NULL OR metadataJson IS NOT NULL);

-- notification events: nada acima de 30 dias
SELECT COUNT(*) FROM notification_events
WHERE created_at <= (strftime('%s','now') * 1000 - 30 * 86400000);

-- devices inativos antigos
SELECT COUNT(*) FROM notification_devices
WHERE is_active = 0
  AND COALESCE(last_seen_at, CAST(strftime('%s', updated_at) AS INTEGER) * 1000, 0)
      <= (strftime('%s','now') * 1000 - 180 * 86400000);

-- download analytics sem identificador
PRAGMA table_xinfo(download_stats);
```

## 8. Exceções e revisão

- **Obrigação legal/fiscal:** invoices de comerciante podem superar a janela
  padrão; registrar a base legal no pedido e revisar anualmente.
- **Incidente de segurança:** preservar `security_audit_log` relevante sob hold
  documentado; o hold não pode incluir seed/share/private key/data key.
- **Menores:** o produto não é direcionado a menores e não coleta idade/KYC.
- Revisão deste documento: trimestral, junto com o drill de restore (B05) e a
  revisão de ameaças (L06).
