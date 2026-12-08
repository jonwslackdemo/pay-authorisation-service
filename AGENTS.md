# Working on payment-authorisation-service (for coding agents)

Read README.md first. These rules apply to every change.

- **Checks:** `npm ci --include=dev`, then `npm run lint`, `npm run typecheck`, `npm test`. All must pass.
- **Evidence for latency or approval issues:** run `npm run simulate` before and after your change and quote the table rows for the affected acquirer.
- **Risk-check settings** live in `src/config/risk.ts`. The risk service's p99 is about 250 ms (EU) and 80 ms (UK). Timeouts must be well above p99; retries need exponential backoff with jitter.
- **Tests first** for bugs: add a failing test, then the fix. Pin config values that matter (timeouts, retries, backoff) with tests.
- **PCI:** never log or expose card numbers, CVV or expiry; use the redacting logger; no `console.log`. Only the test card `4111 1111 1111 1111`, only in tests.
- **No secrets** in code, config or tests.
- **Branches:** `ferris/PAY-<n>-<slug>`. PR titles start with the Jira key (`PAY-15: …`). Fill in every section of the PR template.
- **Scope:** fix what the incident or issue asks. Note other findings in the PR instead of changing them.
