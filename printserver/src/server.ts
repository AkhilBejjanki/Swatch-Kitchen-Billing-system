import cors from "cors";
import express from "express";
import { env } from "./env.js";
import { PrinterService } from "./printer.service.js";
import { printSchema } from "./schema.js";

const app = express();
const printer = new PrinterService();

app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "swach-kitchen-local-printserver" });
});

app.post("/print", async (req, res) => {
  try {
    const payload = printSchema.parse(req.body);
    const authHeader = req.headers.authorization;
    const railwayUrl = env.RAILWAY_API_URL.replace(/\/$/, "");

    if (payload.offline_token) {
      await printer.printReceipt(payload, payload.offline_token);
      res.status(201).json({ token_number: payload.offline_token, created_at: new Date().toISOString() });
      return;
    }

    const orderResponse = await fetch(`${railwayUrl}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {})
      },
      body: JSON.stringify(payload)
    });

    if (!orderResponse.ok) {
      const body = (await orderResponse.json().catch(() => ({ error: "Order could not be saved" }))) as { error?: string };
      res.status(orderResponse.status).json({ error: body.error ?? "Order could not be saved" });
      return;
    }

    const savedOrder = (await orderResponse.json()) as { order_id: string; token_number: number; created_at: string };
    await printer.printReceipt(payload, savedOrder.token_number);
    res.status(201).json(savedOrder);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Printer not found. Check USB connection.";
    const status = message.includes("Printer not found") ? 503 : 400;
    res.status(status).json({ error: message });
  }
});

app.listen(env.PORT, () => {
  console.log(`Swach Kitchen local print server running on http://localhost:${env.PORT}`);
});
