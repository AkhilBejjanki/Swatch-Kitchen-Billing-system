import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

function parseUsbId(value: string): number {
  return value.toLowerCase().startsWith("0x") ? Number.parseInt(value, 16) : Number.parseInt(value, 10);
}

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  PRINTER_USB_VENDOR_ID: z.string().min(1).transform(parseUsbId),
  PRINTER_USB_PRODUCT_ID: z.string().min(1).transform(parseUsbId),
  RAILWAY_API_URL: z.string().url()
});

export const env = envSchema.parse(process.env);
