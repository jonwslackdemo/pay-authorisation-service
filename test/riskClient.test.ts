import { describe, expect, it, vi } from "vitest";
import { backoffDelay, checkRisk, type RiskRequest, RiskUnavailableError } from "../src/clients/riskClient.js";
import { setLogSink } from "../src/logging/logger.js";

setLogSink(() => {});

const request: RiskRequest = {
  paymentId: "p1",
  merchantId: "mer-2001",
  amount: 2500,
  currencyCode: "GBP",
  cardBin: "411111",
  issuingCountry: "GB",
  merchantCountry: "GB",
  region: "UK",
};

describe("checkRisk", () => {
  it("returns the risk decision on the first successful attempt", async () => {
    const transport = vi.fn().mockResolvedValue({ decision: "APPROVE", score: 10 });
    await expect(checkRisk(request, { transport })).resolves.toEqual({ decision: "APPROVE", score: 10 });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("retries after an error and then succeeds", async () => {
    const transport = vi
      .fn()
      .mockRejectedValueOnce(new Error("503"))
      .mockResolvedValue({ decision: "APPROVE", score: 10 });
    const sleep = vi.fn().mockResolvedValue(undefined);
    await expect(checkRisk(request, { transport, sleep })).resolves.toMatchObject({ decision: "APPROVE" });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it("gives up after the configured retries", async () => {
    const transport = vi.fn().mockRejectedValue(new Error("503"));
    const sleep = vi.fn().mockResolvedValue(undefined);
    const config = { timeoutMs: 100, maxRetries: 2, backoffBaseMs: 50, jitter: 0 };
    await expect(checkRisk(request, { transport, sleep, config })).rejects.toBeInstanceOf(RiskUnavailableError);
    expect(transport).toHaveBeenCalledTimes(3);
  });
});

describe("checkRisk time budget", () => {
  it("never sleeps past the remaining risk budget", async () => {
    let clock = 0;
    const transport = vi.fn().mockImplementation(async () => {
      clock += 2400; // one slow failed attempt leaves 100 ms of the 2500 ms budget
      throw new Error("503");
    });
    const sleep = vi.fn().mockResolvedValue(undefined);
    const config = { timeoutMs: 800, maxRetries: 3, backoffBaseMs: 1000, jitter: 0 };
    await expect(checkRisk(request, { transport, sleep, config, now: () => clock })).rejects.toBeInstanceOf(
      RiskUnavailableError,
    );
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0]?.[0]).toBeLessThanOrEqual(100);
  });
});

describe("backoffDelay", () => {
  it("doubles each retry", () => {
    const config = { timeoutMs: 100, maxRetries: 3, backoffBaseMs: 50, jitter: 0 };
    expect([1, 2, 3].map((r) => backoffDelay(r, config))).toEqual([50, 100, 200]);
  });
});
