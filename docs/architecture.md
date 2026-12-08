# Architecture and latency budget (fictional)

| Step | Budget (p95) | Notes |
|---|---|---|
| API + validation | 15 ms | |
| Risk check (EU) | 250 ms | Risk service EU p50 ~150 ms, p99 ~250 ms |
| Risk check (UK) | 80 ms | Risk service UK p50 ~40 ms, p99 ~80 ms |
| Acquirer authorisation | 200 ms | EU Acquirer A, UK Acquirer B |
| **Total** | **< 600 ms** | SLO |

**Fallback rules engine:** used only when the risk service is unavailable after retries. It runs on the legacy rules cluster (~1.6 s) and is deliberately conservative: it declines cross-border payments and payments over €150. Hitting it at volume raises latency and lowers approval rates, so the risk client must not give up early.

**Retry policy:** per-attempt timeout well above p99; at most 2 retries; exponential backoff starting at 50 ms with 20% jitter; total risk budget 2.5 s.
