import cors from "cors";
import express from "express";
import helmet from "helmet";
import cron from "node-cron";
import { supabase } from "./db/supabase.js";
import { env } from "./env.js";
import { errorHandler } from "./middleware/error.js";
import authRoutes from "./routes/auth.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import orderRoutes from "./routes/orders.routes.js";
import reportRoutes from "./routes/reports.routes.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_ORIGIN === "*" ? true : env.FRONTEND_ORIGIN,
    credentials: true
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "swach-kitchen-railway-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reports", reportRoutes);
app.use(errorHandler);

cron.schedule("0 0 * * *", async () => {
  await supabase.rpc("reset_token_sequence");
});

app.listen(env.PORT, () => {
  console.log(`Swach Kitchen Railway API running on port ${env.PORT}`);
});
