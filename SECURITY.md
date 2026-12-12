# Security Policy

Vaultro is self-custodial. We do not hold user funds, shares, data keys,
private keys or passwords. Security reports are handled privately until a fix
is available.

## Reporting a vulnerability

Email **security@vaultro.com.br** with:

1. a short description of the issue and the affected surface;
2. reproduction steps or a proof of concept;
3. the impact you believe is possible;
4. the version, commit, chain or URL where you observed it;
5. a safe way to contact you.

Do not open a public issue, post details on social media or disclose the finding
before we confirm that a fix is available. Never send seed phrases, private
keys, passwords, shares, data keys or production secrets. If a proof of concept
needs test data, use a disposable wallet and testnet assets.

The machine-readable policy is published at
`https://vaultro.com.br/.well-known/security.txt`. The public report section is
`https://vaultro.com.br/security#report-vulnerability`.

## What to expect

- We aim to acknowledge a report within **3 business days**.
- We aim to share an initial triage and remediation timeline within **10
  business days**.
- We ask for up to **90 days** before public disclosure, or less if a fix and a
  coordinated disclosure date are agreed earlier.
- We will keep the reporter informed of material progress and credit the report
  publicly only with explicit consent.

These are targets, not a contractual SLA. A complex contract, recovery or
cross-chain issue may need a longer window; we will say so during triage.

## Scope

In scope:

- wallet clients: web/PWA, mobile (Capacitor), browser extension and desktop;
- key handling, local encryption, signing isolation and transaction preview;
- recovery: share handling, guardian flow, timelock and reveal;
- relayer, gasless intents, fee calculation and nonce handling;
- Workers/APIs, D1/KV/R2 storage, admin surface and notification pipeline;
- smart contracts and upgrade/proxy configuration;
- merchant payment, invoice verification and jackpot flows;
- documentation that could cause a user to lose funds if followed.

Out of scope:

- phishing sites, social engineering, brand impersonation or physical attacks;
- spam, volumetric DoS or traffic floods without a demonstrated security impact;
- findings in third-party providers, wallets or chains that Vaultro does not
  control, unless Vaultro's integration makes the impact worse;
- testnet-only issues with no mainnet equivalent (still useful, lower priority);
- missing headers, cookie flags or best-practice items with no exploit path;
- automated scanner output without a concrete reproduction;
- already public or already reported issues.

## Safe harbor

We will not pursue legal action for good-faith research that follows this
policy, stays within the scope above, avoids privacy violations, does not
destroy or exfiltrate data, does not degrade service for other users and does
not demand payment. This safe harbor does not cover activity that violates
applicable law or the rights of third parties.

Vaultro does not currently operate a paid bug bounty. Recognition and
coordination can be arranged with the reporter's consent.

## Non-security contact

For product support, account questions or general privacy requests, use the
official channels listed at `https://vaultro.com.br/help` and the privacy policy
at `https://vaultro.com.br/privacy`. Do not use the security address for support.
