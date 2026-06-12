import { Router } from "express";
import { formatISO } from "date-fns";
import { z } from "zod";
import { supabase } from "../db/supabase.js";
import { adminOnly, requireAuth, staffOrAdmin } from "../middleware/auth.js";
import type { OrderItemInput, OrderWithItems, PaymentMode } from "../types.js";

const router = Router();

const orderItemSchema = z.object({
  item_id: z.string().uuid(),
  variant_id: z.string().uuid(),
  item_name: z.string().trim().min(1),
  variant_label: z.string().trim().min(1),
  price_paise: z.number().int().positive(),
  quantity: z.number().int().positive()
});

const createOrderSchema = z.object({
  total_paise: z.number().int().nonnegative(),
  payment_mode: z.enum(["cash", "upi", "card"]),
  items: z.array(orderItemSchema).min(1)
});

function assertOrderTotal(items: OrderItemInput[], totalPaise: number): void {
  const expected = items.reduce((sum, item) => sum + item.price_paise * item.quantity, 0);
  if (expected !== totalPaise) {
    throw new Error("Order total does not match line items");
  }
}

export async function createOrder(
  createdBy: string,
  paymentMode: PaymentMode,
  totalPaise: number,
  items: OrderItemInput[]
): Promise<{ order_id: string; token_number: number; created_at: string }> {
  assertOrderTotal(items, totalPaise);
  const { data, error } = await supabase.rpc("create_order_with_token", {
    p_created_by: createdBy,
    p_total_paise: totalPaise,
    p_payment_mode: paymentMode,
    p_items: items
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : undefined;
  if (!row || typeof row.order_id !== "string") {
    throw new Error("Order could not be saved");
  }
  return {
    order_id: row.order_id,
    token_number: Number(row.token_number),
    created_at: String(row.created_at)
  };
}

router.post("/", requireAuth, staffOrAdmin(), async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Missing user session" });
      return;
    }
    const body = createOrderSchema.parse(req.body);
    const order = await createOrder(req.user.sub, body.payment_mode, body.total_paise, body.items);
    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
});

router.get("/", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const date = typeof req.query.date === "string" ? req.query.date : formatISO(new Date(), { representation: "date" });
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("order_date", date)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    res.json((data ?? []) as OrderWithItems[]);
  } catch (error) {
    next(error);
  }
});

export default router;
