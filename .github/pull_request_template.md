## Summary
<!-- Jira key and one-line summary, e.g. PAY-15: Restore risk-check timeout and backoff -->

## Incident / issue
<!-- Link to the Jira issue -->

## Root cause

## Change

## Tests
- [ ] Failing test added first (for bugs)
- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass

## Evidence
<!-- npm run simulate before/after for affected acquirers -->

## PCI and security checklist
- [ ] No card numbers, CVV or expiry logged, stored or returned
- [ ] No secrets in code, config or tests
- [ ] Dependencies unchanged, or reviewed

## Risk and rollback

## Release plan
<!-- Canary 5% for 30 min; gates: p95 < 600 ms, approval within 0.5% of baseline, 5xx < 0.1% -->
