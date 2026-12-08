/**
 * Structured JSON logger that redacts card data (PCI-DSS).
 * Never log request bodies directly; always go through `log`.
 */

const PAN = /\b\d(?:[ -]?\d){12,18}\b/g;
const SENSITIVE_KEYS = new Set(["cardnum", "cardnumber", "pan", "cvv", "cvc", "cardexpiry", "expiry", "track2"]);

export function maskPan(value: string): string {
  return value.replace(PAN, (match) => {
    const digits = match.replace(/\D/g, "");
    return `${digits.slice(0, 6)}${"*".repeat(Math.max(digits.length - 10, 0))}${digits.slice(-4)}`;
  });
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated]";
  if (typeof value === "string") return maskPan(value);
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

export type Level = "debug" | "info" | "warn" | "error";
export type Sink = (line: string) => void;

let sink: Sink = (line) => process.stdout.write(line + "\n");

export function setLogSink(next: Sink): void {
  sink = next;
}

export function log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
  sink(JSON.stringify({ level, time: new Date().toISOString(), message: maskPan(message), ...(redact(fields) as object) }));
}
