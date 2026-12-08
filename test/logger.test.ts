import { describe, expect, it } from "vitest";
import { log, maskPan, redact, setLogSink } from "../src/logging/logger.js";

describe("PCI-safe logging", () => {
  it("masks card numbers in free text", () => {
    expect(maskPan("card 4111 1111 1111 1111 declined")).toBe("card 411111******1111 declined");
  });

  it("redacts sensitive fields at any depth", () => {
    const out = redact({ card: { cardNum: "4111111111111111", cvv: "123" }, note: "ok" }) as { card: Record<string, string>; note: string };
    expect(out.card.cardNum).toBe("[REDACTED]");
    expect(out.card.cvv).toBe("[REDACTED]");
    expect(out.note).toBe("ok");
  });

  it("never writes a full card number to the log", () => {
    const lines: string[] = [];
    setLogSink((line) => lines.push(line));
    log("info", "processing 4111111111111111", { payload: { pan: "4111111111111111" } });
    expect(lines.join("\n")).not.toMatch(/4111111111111111/);
  });
});
