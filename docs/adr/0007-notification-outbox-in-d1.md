# ADR 0007: Transactional outbox in D1 instead of Cloudflare Queues

## Status

Accepted.

## Context

Notification fan-out must follow the intent state changes that create it. A
separate queue introduces a dual-write: the intent update can commit while the
queue publish fails, or the message can be delivered twice after a retry. The
relayer already owns a D1 database per environment and a cron trigger that runs
every minute.

## Decision

Write the notification event and one row per target device to
`notification_outbox` in the same `db.batch` that records the event. A cron
drain claims due rows, sends pushes with `Promise.allSettled`, and updates each
row with exponential backoff. Rows that exhaust `max_attempts` become `dead`
and are counted by the relayer alerting job.

Cloudflare Queues is intentionally not used for this flow. A queue may be added
later for non-transactional work, but it must not replace the atomic
event+outbox write.

## Consequences

1. The event and its delivery work commit or roll back together; there is no
   lost notification window between D1 and a queue.
2. Delivery is at-least-once. Device dedupe and idempotent push payloads are
   required.
3. Cron granularity (one minute) is the delivery latency floor. The drain
   batches due rows rather than opening one request per row.
4. `dead` rows are an operational signal, not silent drops: alerting reads their
   count and the runbook points at `notification_outbox.status='dead'`.
5. A future move to Queues needs a migration that preserves the outbox as the
   source of truth until every pending row is drained.
