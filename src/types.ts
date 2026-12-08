import type { Region } from "./config/risk.js";

export interface Merchant {
  id: string;
  name: string;
  country: string;
  region: Region;
}

/** Card details kept after tokenisation: never the full card number, CVV or expiry. */
export interface MaskedCard {
  bin: string;
  lastDigits: string;
  cardType: "VI" | "MC" | "AM" | "UNKNOWN";
  issuingCountry: string;
}

export interface PaymentHandle {
  id: string;
  paymentHandleToken: string;
  merchantId: string;
  merchantRefNum: string;
  amount: number; // minor units
  currencyCode: string;
  card: MaskedCard;
  status: "PAYABLE" | "COMPLETED" | "EXPIRED";
  createdAt: string;
}

export interface Payment {
  id: string;
  merchantRefNum: string;
  paymentHandleToken: string;
  amount: number;
  currencyCode: string;
  status: "COMPLETED" | "FAILED";
  acquirer: string;
  riskSource: "risk-service" | "fallback-rules";
  error?: { code: string; message: string };
  txnTime: string;
}
