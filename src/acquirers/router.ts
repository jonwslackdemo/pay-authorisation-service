import type { Region } from "../config/risk.js";

export interface AcquirerResult {
  approved: boolean;
  code: string;
}

export type AcquirerClient = (acquirer: string, amount: number, currencyCode: string) => Promise<AcquirerResult>;

/** Fictional acquirers by merchant region. */
export const ACQUIRERS: Record<Region, string> = {
  EU: "EU Acquirer A",
  UK: "UK Acquirer B",
};

export function routeAcquirer(region: Region): string {
  return ACQUIRERS[region];
}

/** Default stub: approves everything (the demo has no real acquirer connection). */
export const stubAcquirer: AcquirerClient = async () => ({ approved: true, code: "00" });
