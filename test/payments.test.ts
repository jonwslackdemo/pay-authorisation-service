import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { setLogSink } from "../src/logging/logger.js";
import { clearHandles } from "../src/store/handles.js";

setLogSink(() => {});
afterEach(() => clearHandles());

// The industry-standard Visa test card; never use real card numbers in tests.
const TEST_CARD = "4111111111111111";

async function handleFor(app: ReturnType<typeof buildApp>, merchantId: string, amount = 2500) {
  const response = await app.inject({
    method: "POST",
    url: "/paymenthub/v1/paymenthandles",
    headers: { "x-merchant-id": merchantId },
    payload: {
      merchantRefNum: "order-123",
      transactionType: "PAYMENT",
      paymentType: "CARD",
      amount,
      currencyCode: "GBP",
      card: { cardNum: TEST_CARD, cardExpiry: { month: 12, year: 2030 }, cvv: "123" },
    },
  });
  return response;
}

describe("payment handles", () => {
  it("tokenises the card and keeps only the masked details", async () => {
    const app = buildApp();
    const response = await handleFor(app, "mer-2001");
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.paymentHandleToken).toMatch(/^PH[0-9A-F]{24}$/);
    expect(body.status).toBe("PAYABLE");
    expect(body.card).toEqual({ bin: "411111", lastDigits: "1111", cardType: "VI", issuingCountry: "GB" });
    expect(JSON.stringify(body)).not.toContain(TEST_CARD);
  });

  it("rejects unknown merchants", async () => {
    const response = await handleFor(buildApp(), "mer-9999");
    expect(response.statusCode).toBe(401);
  });
});

describe("payments", () => {
  it("authorises a UK payment end to end", async () => {
    const app = buildApp();
    const handle = (await handleFor(app, "mer-2001")).json();
    const response = await app.inject({
      method: "POST",
      url: "/paymenthub/v1/payments",
      payload: { merchantRefNum: "order-123", amount: 2500, currencyCode: "GBP", paymentHandleToken: handle.paymentHandleToken },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ status: "COMPLETED", acquirer: "UK Acquirer B", riskSource: "risk-service" });
  });

  it("does not allow a handle to be paid twice", async () => {
    const app = buildApp();
    const handle = (await handleFor(app, "mer-2001")).json();
    const pay = () =>
      app.inject({
        method: "POST",
        url: "/paymenthub/v1/payments",
        payload: { merchantRefNum: "order-123", amount: 2500, currencyCode: "GBP", paymentHandleToken: handle.paymentHandleToken },
      });
    expect((await pay()).statusCode).toBe(201);
    expect((await pay()).statusCode).toBe(400);
  });
});
