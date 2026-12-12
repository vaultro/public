# ADR 0001: One D1 database per worker

## Status

Accepted.

## Context

Workers have different data lifecycles and failure modes: relayer intents and
nonces, status uptime history, registry invoices, price/history caches, token
metadata and download analytics. A shared database couples deploy cadence,
migration risk, quotas and blast radius. It also makes per-worker restore and
retention harder.

## Decision

Each worker that needs relational storage owns its D1 database and a
`migrations_dir`. Migrations are numbered, applied before the Worker deploy, and
production schema is compared against the migrations by `db:parity:check`.

## Consequences

1. A migration only blocks its own worker.
2. Cross-worker joins are not available; data is fetched through the owning
   worker's API or duplicated deliberately with a clear owner.
3. Backup/restore is per database, with one manifest covering all of them.
4. The deploy script fails closed when a migration is pending or the schema
   drifted.
