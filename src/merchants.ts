import type { Merchant } from "./types.js";

/** Fictional demo merchants. */
export const MERCHANTS: Record<string, Merchant> = {
  "mer-1001": { id: "mer-1001", name: "Northwind Gaming Ltd", country: "MT", region: "EU" },
  "mer-1002": { id: "mer-1002", name: "Fjord Travel AS", country: "NO", region: "EU" },
  "mer-2001": { id: "mer-2001", name: "Brightline Retail", country: "GB", region: "UK" },
};
