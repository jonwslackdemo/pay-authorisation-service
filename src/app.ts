import Fastify, { type FastifyInstance } from "fastify";
import type { RiskTransport } from "./clients/riskClient.js";
import { log } from "./logging/logger.js";
import { MERCHANTS } from "./merchants.js";
import { authorisePayment, type AuthoriseDeps } from "./services/authorise.js";
import { createHandle, getHandle, markCompleted, maskCard } from "./store/handles.js";

interface HandleBody {
  merchantRefNum: string;
  transactionType: "PAYMENT";
  paymentType: "CARD";
  amount: number;
  currencyCode: string;
  card: { cardNum: string; cardExpiry: { month: number; year: number }; cvv?: string; holderName?: string; issuingCountry?: string };
}

interface PaymentBody {
  merchantRefNum: string;
  amount: number;
  currencyCode: string;
  paymentHandleToken: string;
  dupCheck?: boolean;
  settleWithAuth?: boolean;
}

/** Fake risk service for local runs: answers in about 30 ms and approves. */
export const localRiskTransport: RiskTransport = (_request, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve({ decision: "APPROVE", score: 12 }), 30);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("aborted"));
    });
  });

export function buildApp(deps: AuthoriseDeps = { riskTransport: localRiskTransport }): FastifyInstance {
  // Fastify's own request logging is off: it would log bodies. We log through the redacting logger.
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ status: "UP" }));

  app.post<{ Body: HandleBody }>("/paymenthub/v1/paymenthandles", async (request, reply) => {
    const merchantId = String(request.headers["x-merchant-id"] ?? "");
    if (!MERCHANTS[merchantId]) return reply.code(401).send({ error: { code: "5279", message: "Unknown merchant." } });
    const body = request.body;
    if (!body?.card?.cardNum || !Number.isInteger(body.amount) || body.amount <= 0) {
      return reply.code(400).send({ error: { code: "5068", message: "Invalid payment handle request." } });
    }
    const handle = createHandle({
      merchantId,
      merchantRefNum: body.merchantRefNum,
      amount: body.amount,
      currencyCode: body.currencyCode,
      card: maskCard(body.card.cardNum, body.card.issuingCountry ?? MERCHANTS[merchantId]!.country),
    });
    log("info", "payment handle created", { merchantId, merchantRefNum: body.merchantRefNum, card: handle.card });
    return reply.code(201).send(handle);
  });

  app.post<{ Body: PaymentBody }>("/paymenthub/v1/payments", async (request, reply) => {
    const body = request.body;
    const handle = body?.paymentHandleToken ? getHandle(body.paymentHandleToken) : undefined;
    if (!handle || handle.status !== "PAYABLE") {
      return reply.code(400).send({ error: { code: "5068", message: "Payment handle is not payable." } });
    }
    const payment = await authorisePayment(
      { handle, merchantRefNum: body.merchantRefNum, amount: body.amount, currencyCode: body.currencyCode },
      deps,
    );
    if (payment.status === "COMPLETED") markCompleted(handle.paymentHandleToken);
    return reply.code(payment.status === "COMPLETED" ? 201 : 402).send(payment);
  });

  return app;
}
