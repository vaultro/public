# ADR 0008: Twelve fixed locales with per-surface dictionaries

## Status

Accepted.

## Context

Vaultro is a global, self-custodial product with no KYC and no fiat rails. The
same person may use the wallet, the recovery portal and a merchant payment page
from different devices and browsers. Locale state cannot depend on an account,
a server session or a chain transaction, and on-chain data must stay
locale-neutral.

## Decision

Support the same twelve locales on every user-facing surface: `en`, `pt`, `es`,
`fr`, `ru`, `zh`, `ja`, `ko`, `hi`, `tr`, `id` and `vi`.

- The wallet keeps `src/locales/<locale>.ts` dictionaries, persists the choice
  in local storage, detects `navigator.language` on first run and falls back to
  English for missing keys.
- The recovery portal uses `i18next` with the browser language detector and an
  English fallback.
- The registry payment page ships its own inline dictionary for the same twelve
  locales and preselects the browser language, while allowing an explicit
  switch.
- API error payloads stay in English and expose stable codes (`INVALID_BODY`,
  `RATE_LIMITED`, `UNSUPPORTED_API_VERSION`); clients translate them. The API
  does not store a user locale.

Adding a locale means adding one dictionary per surface and updating the shared
`SUPPORTED_LANGUAGES` list, not changing the API contract.

## Consequences

1. A user can switch language without an account or a network call.
2. Missing translations degrade to English instead of showing raw keys; the
   wallet logs missing keys once per key/locale pair.
3. The three dictionaries must be kept in sync by review and text validation;
   they are not generated from a single source today.
4. Right-to-left locales are out of scope until an RTL layout is designed.
5. API clients remain responsible for localizing error codes; the server never
   returns user-specific locale state.
