import { randomUUID } from "node:crypto";
import { type AcquirerClient, routeAcquirer, stubAcquirer } from "../acquirers/router.js";
import { checkRisk, type RiskRequest, type RiskResult, type RiskTransport, RiskUnavailableError } from "../clients/riskClient.js";
import { log } from "../logging/logger.js";
import { MERCHANTS } from "../merchants.js";
import type { Payment, PaymentHandle } from "../types.js";
import { FALLBACK_RULES_LATENCY_MS, fallbackRiskDecision } from "./fallbackRules.js";

export interface AuthoriseDeps {
  riskTransport: RiskTransport;
  acquirer?: AcquirerClient;
  sleep?: (ms: number) => Promise<void>;
}

export interface AuthoriseInput {
  handle: PaymentHandle;
  merchantRefNum: string;
  amount: number;
  currencyCode: string;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function authorisePayment(input: AuthoriseInput, deps: AuthoriseDeps): Promise<Payment> {
  const merchant = MERCHANTS[input.handle.merchantId];
  if (!merchant) throw new Error(`unknown merchant ${input.handle.merchantId}`);
  const paymentId = randomUUID();
  const riskRequest: RiskRequest = {
    paymentId,
    merchantId: merchant.id,
    amount: input.amount,
    currencyCode: input.currencyCode,
    cardBin: input.handle.card.bin,
    issuingCountry: input.handle.card.issuingCountry,
    merchantCountry: merchant.country,
    region: merchant.region,
  };

  let risk: RiskResult;
  let riskSource: Payment["riskSource"] = "risk-service";
  try {
    risk = await checkRisk(riskRequest, { transport: deps.riskTransport, sleep: deps.sleep });
  } catch (error) {
    if (!(error instanceof RiskUnavailableError)) throw error;
    // Risk service unavailable: fall back to the (slow, conservative) legacy rules engine.
    log("warn", "risk service unavailable, using fallback rules", { paymentId, region: merchant.region, attempts: error.attempts });
    await (deps.sleep ?? realSleep)(FALLBACK_RULES_LATENCY_MS);
    risk = fallbackRiskDecision(riskRequest);
    riskSource = "fallback-rules";
  }

  const acquirer = routeAcquirer(merchant.region);
  const base = {
    id: paymentId,
    merchantRefNum: input.merchantRefNum,
    paymentHandleToken: input.handle.paymentHandleToken,
    amount: input.amount,
    currencyCode: input.currencyCode,
    acquirer,
    riskSource,
    txnTime: new Date().toISOString(),
  };
  if (risk.decision === "DECLINE") {
    log("info", "payment declined by risk", { paymentId, riskSource, score: risk.score });
    return { ...base, status: "FAILED", error: { code: "3022", message: "The card has been declined due to risk." } };
  }
  const result = await (deps.acquirer ?? stubAcquirer)(acquirer, input.amount, input.currencyCode);
  if (!result.approved) {
    return { ...base, status: "FAILED", error: { code: "3009", message: "The bank declined the transaction." } };
  }
  log("info", "payment approved", { paymentId, acquirer, riskSource });
  return { ...base, status: "COMPLETED" };
}
