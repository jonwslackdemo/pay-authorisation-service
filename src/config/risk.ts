/**
 * Risk-check client settings, per acquiring region.
 *
 * The risk service's p99 latency is about 250 ms for EU traffic and 80 ms for UK
 * traffic (see docs/architecture.md). Timeouts must stay well above p99, and
 * retries must back off so a slow risk service isn't hammered.
 */

export type Region = "EU" | "UK";

export interface RiskClientConfig {
  /** Per-attempt timeout in milliseconds. */
  timeoutMs: number;
  /** Retries after the first attempt. */
  maxRetries: number;
  /** First backoff delay in milliseconds; doubles each retry. 0 disables backoff. */
  backoffBaseMs: number;
  /** Random jitter added to each backoff, as a fraction of the delay (0-1). */
  jitter: number;
}

export const RISK_CLIENT: Record<Region, RiskClientConfig> = {
  // Timeout must sit well above the EU risk service p99 (~250 ms); 80 ms (0522b03) timed out almost every call.
  EU: { timeoutMs: 800, maxRetries: 2, backoffBaseMs: 50, jitter: 0.2 },
  UK: { timeoutMs: 400, maxRetries: 2, backoffBaseMs: 50, jitter: 0.2 },
};

/** Total time budget for risk checks before falling back to the rules engine. */
export const RISK_BUDGET_MS = 1000;
