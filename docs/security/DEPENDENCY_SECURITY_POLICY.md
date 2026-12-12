# Dependency Security Policy

## Objective
Keep production dependency risk continuously bounded and auditable.

## CI Gates
- Mandatory on PR/push:
  - `pnpm audit --prod --audit-level=high`
  - OSV scanner run on lockfile
- Build must fail on **high/critical** vulnerabilities.

## Update Cadence
- Dependabot weekly update cycle (pnpm + GitHub Actions).
- Security patches are prioritized over feature updates.

## SLA
- Critical/High: patch, pin, or mitigate within **48h**.
- Medium: patch within **14 days**.
- Low: scheduled maintenance window.

## Exceptions
- Any accepted exception must include:
  - package name and CVE;
  - compensating controls;
  - expiration date for exception.

## Verification
- Security workflow must remain green on `main`.
- Lockfile updates require review and signed PR approval.

