import { describe, expect, it } from "vitest";
import { fallbackRiskDecision } from "../src/services/fallbackRules.js";
import { routeAcquirer } from "../src/acquirers/router.js";

const base = {
  paymentId: "p1",
  merchantId: "mer-1001",
  amount: 2500,
  currencyCode: "EUR",
  cardBin: "411111",
  issuingCountry: "MT",
  merchantCountry: "MT",
  region: "EU" as const,
};

describe("fallback rules", () => {
  it("approves low-value domestic payments", () => {
    expect(fallbackRiskDecision(base).decision).toBe("APPROVE");
  });
  it("declines cross-border and high-value payments", () => {
    expect(fallbackRiskDecision({ ...base, issuingCountry: "DE" }).decision).toBe("DECLINE");
    expect(fallbackRiskDecision({ ...base, amount: 20000 }).decision).toBe("DECLINE");
  });
});

describe("acquirer routing", () => {
  it("routes by merchant region", () => {
    expect(routeAcquirer("EU")).toBe("EU Acquirer A");
    expect(routeAcquirer("UK")).toBe("UK Acquirer B");
  });
});
