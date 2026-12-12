# Vaultro Threat Model (STRIDE)

## Scope
- Frontend wallet app (`app.vaultro.com.br`, extension, desktop shell, mobile shell).
- Recovery portal (`recovery.vaultro.com.br`).
- Signing and local key handling pipeline.
- Relayer/routing integration boundaries.

## Security Goals
- Prevent private-key exfiltration.
- Prevent unauthorized signing.
- Prevent lock bypass/session resurrection.
- Detect and reduce XSS/supply-chain blast radius.

## Primary Assets
- Private keys / signing capability.
- Recovery session key material.
- Vault ciphertext and key derivation parameters.
- User authorization artifacts (typed-data signatures, intents).

## Trust Boundaries
- Browser/app UI <-> signing module boundary.
- Local encrypted storage <-> in-memory signing state.
- Wallet client <-> RPC/relayer boundary.
- Recovery frontend <-> recovery backend boundary.

## STRIDE Analysis

| Category | Threat | Current Controls | Residual Risk |
|---|---|---|---|
| Spoofing | Forged signing requests from compromised UI state | Zod validation on signing request envelope, account binding by address, hardware path checks | Malicious runtime extensions can still influence UI intent |
| Tampering | Local vault/session payload tampering in storage | AES-GCM integrity, schema-validated payload envelope, TTL checks | Device-level malware can still delete/roll back data |
| Repudiation | User dispute of signed operations | Deterministic EIP-712 payloads, relayer audit trails, transaction hashes | Off-chain intent disputes require retained logs |
| Information Disclosure | Private key leakage from JS memory/storage | Isolated key manager, non-extractable session key, no plaintext recovery session persistence | Compromised endpoint can still intercept user input pre-encryption |
| Denial of Service | Lockout, RPC/provider exhaustion, malicious payload floods | RPC fallback/racing, schema guards, short-lived sessions | Sustained endpoint DoS still possible |
| Elevation of Privilege | Bypass lock/session controls to sign | Session wipe on lock/logout, encrypted session envelope, keyring lock zeroization | Rooted/jailbroken environments reduce local guarantees |

## Attack Tree (High-Level)

### A) Exfiltrate key material
- A1: Read plaintext key from local storage.
  - Mitigation: encrypted-at-rest session payload only; no plaintext fallback.
- A2: Dump key from JS memory.
  - Mitigation: isolated key manager + zeroization paths.
- A3: Inject script and exfiltrate secrets.
  - Mitigation: strict CSP + Trusted Types + DOM sink cleanup.

### B) Bypass lock / sign without user intent
- B1: Replay stale session payload.
  - Mitigation: envelope expiry + sliding TTL + wipe on lock/logout.
- B2: Trigger signing with malformed payload.
  - Mitigation: Zod schema validation in signing gateway.
- B3: Switch account context during signing race.
  - Mitigation: account-address binding in signing handlers.

### C) Unauthorized signature via supply chain
- C1: Compromised transitive dependency.
  - Mitigation: CI dependency audit gates + Dependabot updates.
- C2: Malicious build/toolchain plugin.
  - Mitigation: pinned lockfile + CI review gates + release signing process.

## Hardening Backlog (Security Program)
- Enforce CSP/TT parity across all static surfaces with no inline script execution.
- Add continuous pentest cadence and post-fix verification.
- Expand origin/device binding checks for recovery flow.
- Add runtime integrity telemetry (tamper signal, rooted/jailbroken hints in mobile shells).

