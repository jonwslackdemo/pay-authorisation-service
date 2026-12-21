import { describe, expect, it } from "vitest";
import { RISK_BUDGET_MS, RISK_CLIENT } from "../src/config/risk.js";

// Risk service p99 latency in ms (docs/architecture.md).
const P99 = { EU: 250, UK: 80 } as const;

describe("risk client retries and backoff", () => {
  it.each(["EU", "UK"] as const)("%s retries at most twice with exponential backoff and jitter", (region) => {
    const config = RISK_CLIENT[region];
    expect(config.maxRetries).toBeLessThanOrEqual(2);
    expect(config.backoffBaseMs).toBeGreaterThanOrEqual(50);
    expect(config.jitter).toBeGreaterThan(0);
    expect(config.jitter).toBeLessThanOrEqual(1);
  });
});

describe("risk budget", () => {
  it("fits inside the latency SLO headroom and covers one full EU attempt", () => {
    expect(RISK_BUDGET_MS).toBeLessThanOrEqual(1000);
    expect(RISK_BUDGET_MS).toBeGreaterThanOrEqual(RISK_CLIENT.EU.timeoutMs);
  });
});

describe("risk client timeouts", () => {
  it.each(["EU", "UK"] as const)("%s per-attempt timeout is well above the risk service p99", (region) => {
    expect(RISK_CLIENT[region].timeoutMs).toBeGreaterThanOrEqual(P99[region] * 2);
  });

  it("EU per-attempt timeout is 800 ms (the pre-0522b03 value)", () => {
    expect(RISK_CLIENT.EU.timeoutMs).toBe(800);
  });
});
