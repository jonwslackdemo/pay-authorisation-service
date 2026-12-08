# Security

- PCI-DSS scope: this service handles card data only at the payment-handle step and must never log, persist or return full card numbers, CVV or expiry.
- Secrets (acquirer keys, risk-service credentials) come from environment variables injected by the platform. Never commit secrets; CI runs CodeQL and dependency review on every PR.
- Report vulnerabilities to the AppSec team in #pay-sec-appsec-reviews (fictional).
