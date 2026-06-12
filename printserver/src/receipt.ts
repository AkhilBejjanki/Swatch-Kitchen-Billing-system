import type { PrintPayload } from "./schema.js";

function rupees(paise: number): string {
  return `Rs ${Math.round(paise / 100)}`;
}

export function buildReceiptLines(payload: PrintPayload, tokenNumber: number | string): string[] {
  const token = typeof tokenNumber === "number" ? `#${String(tokenNumber).padStart(3, "0")}` : tokenNumber;
  const now = new Date();
  const lines: string[] = [];
  lines.push("SWACH KITCHEN");
  lines.push("Hyderabad");
  lines.push(now.toLocaleString("en-IN"));
  lines.push(`Token ${token}`);
  lines.push("--------------------------------");
  for (const item of payload.items) {
    const label = `${item.quantity} x ${item.item_name} ${item.variant_label}`;
    lines.push(label.slice(0, 32));
    lines.push(`${rupees(item.price_paise)} each   ${rupees(item.price_paise * item.quantity)}`);
  }
  lines.push("--------------------------------");
  lines.push(`Total: ${rupees(payload.total_paise)}`);
  lines.push(`Payment: ${payload.payment_mode.toUpperCase()}`);
  lines.push("");
  lines.push("Cut here");
  lines.push("✂ ------------------------------");
  lines.push("");
  lines.push("KITCHEN COPY");
  lines.push(`Token ${token}`);
  lines.push("--------------------------------");
  for (const item of payload.items) {
    lines.push(`${item.quantity} x ${item.item_name} ${item.variant_label}`.slice(0, 32));
  }
  lines.push("--------------------------------");
  return lines;
}
