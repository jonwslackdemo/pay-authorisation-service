import { RISK_BUDGET_MS, type Region, type RiskClientConfig, RISK_CLIENT } from "../config/risk.js";
import { log } from "../logging/logger.js";

export interface RiskRequest {
  paymentId: string;
  merchantId: string;
  amount: number;
  currencyCode: string;
  cardBin: string;
  issuingCountry: string;
  merchantCountry: string;
  region: Region;
}

export interface RiskResult {
  decision: "APPROVE" | "DECLINE";
  score: number;
}

/** Calls the fraud/risk service. Must reject when `signal` aborts. */
export type RiskTransport = (request: RiskRequest, signal: AbortSignal) => Promise<RiskResult>;

export class RiskUnavailableError extends Error {
  constructor(
    readonly attempts: number,
    readonly elapsedMs: number,
  ) {
    super(`risk service unavailable after ${attempts} attempt(s), ${elapsedMs} ms`);
  }
}

/** Delay before retry number `retry` (1-based): exponential backoff with jitter. */
export function backoffDelay(retry: number, config: RiskClientConfig, random: () => number = Math.random): number {
  if (config.backoffBaseMs <= 0) return 0;
  const base = config.backoffBaseMs * 2 ** (retry - 1);
  return Math.round(base * (1 + config.jitter * random()));
}

export interface RiskClientDeps {
  transport: RiskTransport;
  config?: RiskClientConfig;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Ask the risk service, retrying on timeouts and errors. Throws RiskUnavailableError when out of attempts. */
export async function checkRisk(request: RiskRequest, deps: RiskClientDeps): Promise<RiskResult> {
  const config = deps.config ?? RISK_CLIENT[request.region];
  const sleep = deps.sleep ?? realSleep;
  const now = deps.now ?? Date.now;
  const started = now();
  let attempt = 0;
  while (true) {
    attempt += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      return await deps.transport(request, controller.signal);
    } catch (error) {
      log("warn", "risk-check attempt failed", {
        paymentId: request.paymentId,
        region: request.region,
        attempt,
        timeoutMs: config.timeoutMs,
        reason: controller.signal.aborted ? "timeout" : String(error),
      });
    } finally {
      clearTimeout(timer);
    }
    const elapsed = now() - started;
    if (attempt > config.maxRetries || elapsed >= RISK_BUDGET_MS) {
      throw new RiskUnavailableError(attempt, elapsed);
    }
    // Never sleep past the remaining budget, or the total can overrun RISK_BUDGET_MS.
    await sleep(Math.min(backoffDelay(attempt, config), RISK_BUDGET_MS - elapsed));
  }
}

export { RISK_CLIENT };
