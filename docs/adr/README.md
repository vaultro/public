# Architecture Decision Records

Short, durable records of structural decisions. Each ADR has a status
(`proposed`, `accepted`, `superseded`), context, decision and consequences.

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-per-worker-d1.md) | One D1 database per worker with versioned migrations and schema parity | accepted |
| [0002](0002-durable-objects-nonce.md) | Durable Objects for nonce sequencing and distributed rate limit | accepted |
| [0003](0003-settler-fee-model.md) | Settler-mediated fees; `normalModeFree` only bypasses the gas markup | accepted |
| [0004](0004-recovery-without-relayer-secrets.md) | Recovery never sends shares or keys to the relayer | accepted |
| [0005](0005-shared-edge-layer.md) | Shared validation, resilience, rate limit, readiness and alerting modules | accepted |
| [0006](0006-coverage-ratchet.md) | Coverage gate is a ratchet, not a fixed aspirational floor | accepted |
| [0007](0007-notification-outbox-in-d1.md) | Notification fan-out uses a transactional D1 outbox, not Cloudflare Queues | accepted |
| [0008](0008-twelve-locales.md) | Twelve fixed locales with per-surface dictionaries and English fallback | accepted |

New ADRs should be numbered sequentially and never rewritten after acceptance;
supersede them with a new record instead.
