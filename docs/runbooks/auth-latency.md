# Runbook: authorisation latency up / approval rate down

*Fictional demo runbook. The Slack canvas "Incident Runbook: Auth latency" is the primary copy.*

**Triggers:** p95 authorisation latency > 600 ms for 10 min, or approval rate > 1% below baseline, or error-budget burn > 6×.

1. **Scope:** which acquirer or region? Check the dashboard (p95 by acquirer, approval rate, fallback rate).
2. **Recent changes:** `git log` on `src/config/` and `src/clients/` for the last 7 days; check #pay-releases.
3. **Risk dependency:** is the fallback-rules rate up? High fallback rate means the risk client is giving up: check timeouts, retries and backoff in `src/config/risk.ts` against risk-service p99.
4. **Reproduce:** `npm run simulate` and compare with the SLO lines.
5. **Mitigate:** revert or correct the config change via a PR (no hot edits in production). Canary at 5% for 30 minutes.
6. **Verify:** p95 < 600 ms, approval within 0.5% of baseline, fallback rate ~0%, 5xx < 0.1%.
7. **Communicate:** updates in the incident channel every 30 minutes; release note in #pay-releases; update the Jira incident (root cause, PR, status).
