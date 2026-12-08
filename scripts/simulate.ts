/**
 * Synthetic load for the authorisation path: `npm run simulate [-- --json] [-- --count 2000]`.
 *
 * Replays the current risk-client settings (timeouts, retries, backoff) against
 * modelled risk-service latencies and prints p95 latency, approval rate and
 * error-budget burn per acquirer. Deterministic (seeded), runs in about a second.
 * All traffic and merchants are fictional.
 */
import { RISK_CLIENT, type Region } from "../src/config/risk.js";
import { ACQUIRERS } from "../src/acquirers/router.js";
import { FALLBACK_MAX_AMOUNT, FALLBACK_RULES_LATENCY_MS } from "../src/services/fallbackRules.js";
import { modelRiskCall, mulberry32, normal } from "../src/sim/model.js";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const countArg = args.indexOf("--count");
const COUNT = countArg >= 0 ? Number(args[countArg + 1]) : 2000;

// Service levels (fictional).
const SLO_P95_MS = 600;
const BASELINE_APPROVAL = 97.3;
const SLO_FAST_MS = 1000; // 99% of authorisations should complete within 1 s
const ERROR_BUDGET = 0.01;

const RISK_LATENCY: Record<Region, { mean: number; sd: number }> = {
  EU: { mean: 150, sd: 45 },
  UK: { mean: 40, sd: 12 },
};
const RISK_DECLINE_RATE = 0.02;
const ACQUIRER_APPROVAL = 0.993;

interface Sample {
  region: Region;
  latencyMs: number;
  approved: boolean;
  fallback: boolean;
  attempts: number;
}

const random = mulberry32(42);
const samples: Sample[] = [];
for (let i = 0; i < COUNT; i++) {
  const region: Region = random() < 0.6 ? "EU" : "UK";
  const amount = random() < 0.04 ? 15000 + Math.round(random() * 40000) : 500 + Math.round(random() * 12000);
  const crossBorder = random() < 0.075;
  const lat = RISK_LATENCY[region];
  const risk = modelRiskCall(RISK_CLIENT[region], () => normal(random, lat.mean, lat.sd), random);
  let latency = 15 + risk.elapsedMs;
  let approved: boolean;
  if (risk.ok) {
    approved = random() >= RISK_DECLINE_RATE;
  } else {
    latency += FALLBACK_RULES_LATENCY_MS;
    approved = !(amount > FALLBACK_MAX_AMOUNT || crossBorder);
  }
  if (approved) {
    latency += normal(random, 120, 30, 40);
    approved = random() < ACQUIRER_APPROVAL;
  }
  samples.push({ region, latencyMs: Math.round(latency), approved, fallback: !risk.ok, attempts: risk.attempts });
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
}

function stats(group: Sample[]) {
  const latencies = group.map((s) => s.latencyMs);
  const slow = group.filter((s) => s.latencyMs > SLO_FAST_MS).length / Math.max(group.length, 1);
  return {
    count: group.length,
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    approvalRate: Math.round((1000 * group.filter((s) => s.approved).length) / Math.max(group.length, 1)) / 10,
    fallbackRate: Math.round((1000 * group.filter((s) => s.fallback).length) / Math.max(group.length, 1)) / 10,
    avgRiskAttempts: Math.round((10 * group.reduce((n, s) => n + s.attempts, 0)) / Math.max(group.length, 1)) / 10,
    errorBudgetBurn: Math.round((10 * slow) / ERROR_BUDGET) / 10,
  };
}

const byAcquirer = Object.fromEntries(
  (Object.keys(ACQUIRERS) as Region[]).map((r) => [ACQUIRERS[r], stats(samples.filter((s) => s.region === r))]),
);
const overall = stats(samples);
const checks = {
  p95: overall.p95Ms < SLO_P95_MS,
  approval: overall.approvalRate >= BASELINE_APPROVAL - 0.5,
  errorBudget: overall.errorBudgetBurn <= 1,
};
const config = Object.fromEntries((Object.keys(RISK_CLIENT) as Region[]).map((r) => [r, RISK_CLIENT[r]]));

if (asJson) {
  console.log(JSON.stringify({ count: COUNT, config, byAcquirer, overall, checks }, null, 2));
} else {
  const pad = (s: string | number, n: number) => String(s).padStart(n);
  console.log(`Synthetic authorisations: ${COUNT} (seeded, fictional traffic)`);
  console.log(`Risk client config: EU ${JSON.stringify(RISK_CLIENT.EU)} | UK ${JSON.stringify(RISK_CLIENT.UK)}\n`);
  console.log(`${"Acquirer".padEnd(16)}${pad("count", 7)}${pad("p50", 8)}${pad("p95", 8)}${pad("p99", 8)}${pad("approval", 10)}${pad("fallback", 10)}${pad("attempts", 10)}${pad("burn", 8)}`);
  for (const [name, s] of [...Object.entries(byAcquirer), ["ALL", overall] as const]) {
    console.log(
      `${String(name).padEnd(16)}${pad(s.count, 7)}${pad(s.p50Ms + "ms", 8)}${pad(s.p95Ms + "ms", 8)}${pad(s.p99Ms + "ms", 8)}` +
        `${pad(s.approvalRate + "%", 10)}${pad(s.fallbackRate + "%", 10)}${pad(s.avgRiskAttempts, 10)}${pad(s.errorBudgetBurn + "x", 8)}`,
    );
  }
  const mark = (ok: boolean) => (ok ? "PASS" : "FAIL");
  console.log(`\nSLO p95 < ${SLO_P95_MS}ms ............ ${mark(checks.p95)} (${overall.p95Ms}ms)`);
  console.log(`Approval within 0.5% of ${BASELINE_APPROVAL}% ... ${mark(checks.approval)} (${overall.approvalRate}%)`);
  console.log(`Error budget burn <= 1x ......... ${mark(checks.errorBudget)} (${overall.errorBudgetBurn}x)`);
}
