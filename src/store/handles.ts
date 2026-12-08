import { randomBytes, randomUUID } from "node:crypto";
import type { MaskedCard, PaymentHandle } from "../types.js";

const handles = new Map<string, PaymentHandle>();

export function cardType(cardNum: string): MaskedCard["cardType"] {
  if (/^4/.test(cardNum)) return "VI";
  if (/^(5[1-5]|2[2-7])/.test(cardNum)) return "MC";
  if (/^3[47]/.test(cardNum)) return "AM";
  return "UNKNOWN";
}

/** Tokenise card details: keep only BIN, last digits and type. The full number is discarded. */
export function maskCard(cardNum: string, issuingCountry: string): MaskedCard {
  const digits = cardNum.replace(/\D/g, "");
  return { bin: digits.slice(0, 6), lastDigits: digits.slice(-4), cardType: cardType(digits), issuingCountry };
}

export function createHandle(input: Omit<PaymentHandle, "id" | "paymentHandleToken" | "status" | "createdAt">): PaymentHandle {
  const handle: PaymentHandle = {
    ...input,
    id: randomUUID(),
    paymentHandleToken: `PH${randomBytes(12).toString("hex").toUpperCase()}`,
    status: "PAYABLE",
    createdAt: new Date().toISOString(),
  };
  handles.set(handle.paymentHandleToken, handle);
  return handle;
}

export function getHandle(token: string): PaymentHandle | undefined {
  return handles.get(token);
}

export function markCompleted(token: string): void {
  const handle = handles.get(token);
  if (handle) handle.status = "COMPLETED";
}

export function clearHandles(): void {
  handles.clear();
}
