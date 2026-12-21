/**
 * Latency model used by `npm run simulate`. It replays the risk client's real
 * timeout, retry and backoff settings (src/config/risk.ts, backoffDelay) against
 * synthetic risk-service latencies, without waiting in real time.
 */
import type { RiskClientConfig } from "../config/risk.js";
import { RISK_BUDGET_MS } from "../config/risk.js";
import { backoffDelay } from "../clients/riskClient.js";

export interface ModelledCall {
  ok: boolean;
  attempts: number;
  elapsedMs: number;
}

export function modelRiskCall(config: RiskClientConfig, sampleLatency: () => number, random: () => number): ModelledCall {
  let elapsed = 0;
  let attempt = 0;
  while (true) {
    attempt += 1;
    const latency = sampleLatency();
    if (latency <= config.timeoutMs) return { ok: true, attempts: attempt, elapsedMs: elapsed + latency };
    elapsed += config.timeoutMs;
    if (attempt > config.maxRetries || elapsed >= RISK_BUDGET_MS) return { ok: false, attempts: attempt, elapsedMs: elapsed };
    elapsed += Math.min(backoffDelay(attempt, config, random), RISK_BUDGET_MS - elapsed);
  }
}

/** Small seeded PRNG so simulation runs are repeatable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normally distributed sample (Box-Muller), clamped to at least `min`. */
export function normal(random: () => number, mean: number, sd: number, min = 1): number {
  const u = Math.max(random(), 1e-9);
  const v = random();
  return Math.max(min, mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v));
}
