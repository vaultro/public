# ADR 0006: Coverage ratchet

## Status

Accepted.

## Context

The repository had a fixed 60/60/40/50 coverage target while the real coverage
was below 50% on lines, dragged down by legacy client engines. The gate was
permanently red, so contributors ignored it and new regressions hid in the noise.

## Decision

Replace the fixed floor with a ratchet:

1. `coverage-baseline.json` stores the current floor per metric.
2. `scripts/coverage-ratchet.ts` fails if lines, statements, branches or
   functions drop more than 0.3 pp below the floor.
3. When coverage genuinely improves, `coverage:ratchet:update` raises the floor
   in the same change that adds the tests.
4. The aspirational 60/60/40/50 target remains documented in
   `docs/ops/COVERAGE_PLAN.md` with an ordered plan to reach it.

## Consequences

1. The gate is green on a healthy change and red on a real regression.
2. Coverage can only move up deliberately; it cannot silently decay.
3. The team still needs to add tests for legacy modules to reach the target.
4. Mutation testing remains a separate, future gate.
