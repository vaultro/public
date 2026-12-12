# ADR 0005: Shared edge layer

## Status

Accepted.

## Context

Each worker had its own validation, outbound fetch, rate limit and readiness
code, with different timeouts, error shapes and security properties. This made
SSRF, payload limits and observability inconsistent across the surface.

## Decision

`@vaultro/shared` owns five cross-cutting modules:

1. `validation`: Zod schemas and `readOptionalJsonBody` for every public or
   mutating endpoint.
2. `resilience`: host allowlist, URL checks, timeout, bounded retry, circuit
   breaker and response-size cap.
3. `ratelimit`: distributed rate limit through the `RequestNonceStore` Durable
   Object, with a documented local fallback.
4. `readiness`: `/ready` checks for D1/KV/R2/DO with independent timeouts.
5. `alerts`: webhook delivery, sanitization, dedupe and resolution.

Workers may keep domain-specific logic, but they must not reimplement these
concerns or call raw `fetch` for outbound provider traffic.

## Consequences

1. A security fix lands once and reaches every worker.
2. The public error shape and rate-limit headers are consistent.
3. A shared package change requires worker type-check and deploy validation.
4. Provider-specific allowlists stay in the worker, close to the URL literal.
