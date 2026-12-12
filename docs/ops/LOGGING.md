# Structured Logging

All Vaultro Workers emit one JSON object per log line through
`@vaultro/shared/logger`.

## Record shape

Request logs always include:

| Field | Description |
| --- | --- |
| `level` | `debug`, `info`, `warn` or `error` |
| `msg` | `request` for the request line, otherwise the original message |
| `worker` | Worker name (`relayer`, `registry`, `rpc`, ...) |
| `route` | Request path without the query string |
| `method` | HTTP method |
| `status` | Final HTTP status |
| `durationMs` | Wall-clock request duration |
| `correlationId` | UUID echoed in `X-Vaultro-Correlation-Id` |
| `errorCode` | Stable API code when available, otherwise `HTTP_<status>` |
| `timestamp` | ISO-8601 timestamp |

## Sampling and retention

- `4xx` and `5xx` requests are always logged.
- Successful requests are sampled deterministically from the correlation UUID.
- `LOG_SAMPLE_RATE` accepts `0..1`; the default is `0.1` (10%).
- Set `LOG_SAMPLE_RATE=1` only in short-lived diagnostics. Production keeps
  sampling to control volume.
- Cloudflare Workers Logs remains the retention source; use Logpush when logs
  must be retained outside Cloudflare.

## Redaction

Names matching `password`, `secret`, `token`, `apiKey`, `privateKey`,
`mnemonic`, `seed`, `share`, `dataKey`, `authorization`, `cookie`, `session`,
`jwt`, `totp`, `credential`, `signature` or `auth` are replaced with
`[REDACTED]`. PII keys such as `email`, `phone`, `ip`, `fullName` and
`addressLine` are also redacted. Bearer credentials, JWTs and secret query
parameters are removed from strings. Depth, array size and string length are
bounded.

## Queries

Live tail for one worker:

```powershell
corepack pnpm exec wrangler tail relayer --format json
```

Filter a production investigation by correlation ID:

```powershell
corepack pnpm exec wrangler tail relayer --format json --search <correlation-id>
```

Cloudflare Workers Logs can filter by the JSON fields, for example:

- `$metadata.worker.scriptName = "relayer" AND $metadata.level = "error"`
- `$metadata.message CONTAINS "\"status\":500"`
- `$metadata.message CONTAINS "\"route\":\"/api/submit\""`
- `$metadata.message CONTAINS "\"errorCode\":\"UNSUPPORTED_API_VERSION\""`

Recommended panels:

1. Requests per route and status class.
2. 5xx rate by worker and route.
3. p50/p95 `durationMs` by route.
4. `errorCode` top values.
5. Requests without `correlationId` (should be zero).

## Adding a worker

At module scope, before `new Hono(...)`:

```ts
installStructuredConsole('<worker>');
```

After the correlation middleware:

```ts
app.use('*', requestLogger('<worker>'));
```

`tests/unit/logger.test.ts` fails when a worker is missing either call.
