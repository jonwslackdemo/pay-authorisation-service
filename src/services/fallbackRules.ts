import type { RiskRequest, RiskResult } from "../clients/riskClient.js";

/**
 * Legacy synchronous rules engine, used only when the risk service is unavailable.
 * It is conservative (declines higher-value and cross-border payments) and slow:
 * it runs on the legacy rules cluster, about 1.6 s per call.
 */
export const FALLBACK_RULES_LATENCY_MS = 1600;
export const FALLBACK_MAX_AMOUNT = 15000; // minor units

export function fallbackRiskDecision(request: RiskRequest): RiskResult {
  const crossBorder = request.issuingCountry !== request.merchantCountry;
  if (request.amount > FALLBACK_MAX_AMOUNT || crossBorder) {
    return { decision: "DECLINE", score: 80 };
  }
  return { decision: "APPROVE", score: 40 };
}
