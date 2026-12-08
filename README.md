# payment-authorisation-service

Card payment authorisation for the **Merchant Payments** squad (fictional demo environment).
Merchants create a **payment handle** (card details are tokenised), then a **payment** that uses the handle's token.
The flow is modelled on the public two-step Payments API pattern (payment handles, then payments).

> **Fictional demo environment.** Not PaySafe systems, data or processes. All merchants, acquirers, people and traffic are invented.

## Architecture
```
POST /paymenthub/v1/paymenthandles ──► tokenise card (keep BIN + last 4 only) ──► handle (PAYABLE)
POST /paymenthub/v1/payments ──► risk-check client ──► risk service (fraud scoring)
                                      │  timeout / retry / backoff per region (src/config/risk.ts)
                                      └─ unavailable? ──► fallback rules engine (slow, conservative)
                               ──► acquirer routing: EU merchants → EU Acquirer A, UK → UK Acquirer B
```
| Path | Purpose |
|---|---|
| `src/app.ts` | HTTP API (Fastify): payment handles, payments, health |
| `src/clients/riskClient.ts` | Risk-check client: per-attempt timeout, retries, exponential backoff with jitter |
| `src/config/risk.ts` | **Risk-check settings per region** (timeouts, retries, backoff) |
| `src/services/authorise.ts` | Authorisation flow: risk → fallback rules if unavailable → acquirer |
| `src/services/fallbackRules.ts` | Legacy rules engine used only when risk is unavailable (~1.6 s, declines cross-border and > €150) |
| `src/logging/logger.ts` | Structured logger with card-data redaction |
| `src/sim/model.ts`, `scripts/simulate.ts` | Synthetic load model for latency and approval rate |
| `docs/runbooks/auth-latency.md` | Incident runbook: authorisation latency / approval-rate drop |

See `docs/architecture.md` for latency budgets and SLOs.

## Run and test
```bash
npm ci --include=dev
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm test            # Vitest unit tests
npm run simulate    # synthetic load: p95, approval rate, error-budget burn per acquirer
npm run dev         # local server on :8080 with a fake risk service
```

## Service levels (fictional)
| Indicator | Objective |
|---|---|
| p95 authorisation latency | < 600 ms |
| Approval rate | within 0.5% of the 97.3% baseline |
| Fast authorisations (< 1 s) | 99% (error budget 1%) |

## Coding standards
- TypeScript strict mode; small, focused changes with unit tests for every behaviour change.
- Bug fixes start with a failing test that reproduces the problem.
- Timeouts must stay well above the dependency's p99 latency; retries must use exponential backoff with jitter (`backoffDelay`). Never retry without backoff.
- Config changes to `src/config/` need a test that pins the expected values and a note in the PR on the latency impact.

## PCI-DSS rules (mandatory)
- **Never log, print, persist or return a full card number (PAN), CVV or expiry.** Use `log()` from `src/logging/logger.ts`, which redacts card data; never `console.log` (lint enforces this).
- Card numbers exist only in the payment-handle request and are discarded after tokenisation; keep only BIN, last 4 and card type.
- The only card number allowed in code is the industry-standard test card `4111 1111 1111 1111`, and only in tests.
- **No secrets in code or config.** Use environment variables; see `SECURITY.md`.

## Contributing
Branch from `main`, open a PR using the template, and get CI green (lint, typecheck, tests, CodeQL, dependency review) plus sign-off from a Payments Engineer and AppSec before merging. `main` is protected.
