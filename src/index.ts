import { buildApp } from "./app.js";
import { log } from "./logging/logger.js";

const port = Number(process.env.PORT ?? 8080);
const app = buildApp();
app
  .listen({ port, host: "0.0.0.0" })
  .then(() => log("info", "payment-authorisation-service listening", { port }))
  .catch((error: unknown) => {
    log("error", "failed to start", { error: String(error) });
    process.exit(1);
  });
