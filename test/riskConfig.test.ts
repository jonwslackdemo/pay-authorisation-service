import { describe, expect, it } from "vitest";
import { RISK_BUDGET_MS, RISK_CLIENT, type Region } from "../src/config/risk.js";

// Risk service p99 latency per region (see docs/architecture.md).
const RISK_P99_MS: Record<Region, number> = { EU: 250, UK: 80 };

describe("risk client timeouts", () => {
  it("pins the EU per-attempt timeout at 800 ms", () => {
    expect(RISK_CLIENT.EU.timeoutMs).toBe(800);
  });

  it("pins the UK per-attempt timeout at 400 ms", () => {
    expect(RISK_CLIENT.UK.timeoutMs).toBe(400);
  });

  it.each(["EU", "UK"] as Region[])("%s timeout is well above the risk service p99", (region) => {
    expect(RISK_CLIENT[region].timeoutMs).toBeGreaterThanOrEqual(RISK_P99_MS[region] * 2);
  });
});

describe("risk budget", () => {
  it("is large enough for one full EU attempt", () => {
    expect(RISK_BUDGET_MS).toBeGreaterThanOrEqual(RISK_CLIENT.EU.timeoutMs);
  });
});
