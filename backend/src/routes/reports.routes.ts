import { Router } from "express";
import { formatISO } from "date-fns";
import * as XLSX from "xlsx";
import { supabase } from "../db/supabase.js";
import { adminOnly, requireAuth } from "../middleware/auth.js";
import type { OrderWithItems, PaymentMode } from "../types.js";

const router = Router();

interface PaymentBreakdown {
  cash: number;
  upi: number;
  card: number;
}

interface TopItem {
  item_name: string;
  quantity: number;
  revenue_paise: number;
}

function buildDailyReport(orders: OrderWithItems[]) {
  const payment: PaymentBreakdown = { cash: 0, upi: 0, card: 0 };
  const topItems = new Map<string, TopItem>();

  for (const order of orders) {
    payment[order.payment_mode as PaymentMode] += order.total_paise;
    for (const item of order.order_items) {
      const existing = topItems.get(item.item_name) ?? {
        item_name: item.item_name,
        quantity: 0,
        revenue_paise: 0
      };
      existing.quantity += item.quantity;
      existing.revenue_paise += item.quantity * item.price_paise;
      topItems.set(item.item_name, existing);
    }
  }

  const total_revenue_paise = orders.reduce((sum, order) => sum + order.total_paise, 0);
  return {
    total_revenue_paise,
    order_count: orders.length,
    payment_mode_breakdown: payment,
    top_items: [...topItems.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
    recent_orders: orders.slice(0, 10)
  };
}

async function loadOrders(date: string): Promise<OrderWithItems[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("order_date", date)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as OrderWithItems[];
}

function orderRows(orders: OrderWithItems[]) {
  return orders.map((order) => ({
    Token: `#${String(order.token_number).padStart(3, "0")}`,
    Time: new Date(order.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    Items: order.order_items.map((item) => `${item.quantity}x ${item.item_name} ${item.variant_label}`).join(", "),
    Total: order.total_paise / 100,
    "Payment Mode": order.payment_mode.toUpperCase()
  }));
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function createSimplePdf(date: string, orders: OrderWithItems[]): Buffer {
  const lines = [
    `Swach Kitchen Daily Report - ${date}`,
    "",
    ...orderRows(orders).map((row) => `${row.Token}  ${row.Time}  ${row.Items}  Rs ${row.Total}  ${row["Payment Mode"]}`)
  ];
  const content = [
    "BT",
    "/F1 14 Tf",
    "50 790 Td",
    ...lines.flatMap((line, index) => [
      index === 0 ? "" : "0 -18 Td",
      `(${escapePdfText(line).slice(0, 120)}) Tj`
    ]).filter((line) => line.length > 0),
    "ET"
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
}

router.get("/daily", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const date = typeof req.query.date === "string" ? req.query.date : formatISO(new Date(), { representation: "date" });
    const orders = await loadOrders(date);
    res.json(buildDailyReport(orders));
  } catch (error) {
    next(error);
  }
});

router.get("/export", requireAuth, adminOnly(), async (req, res, next) => {
  try {
    const date = typeof req.query.date === "string" ? req.query.date : formatISO(new Date(), { representation: "date" });
    const format = req.query.format === "xlsx" ? "xlsx" : "pdf";
    const orders = await loadOrders(date);
    if (format === "xlsx") {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(orderRows(orders)), "Daily Report");
      const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }) as Buffer;
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="swach-report-${date}.xlsx"`);
      res.send(buffer);
      return;
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="swach-report-${date}.pdf"`);
    res.send(createSimplePdf(date, orders));
  } catch (error) {
    next(error);
  }
});

export default router;
