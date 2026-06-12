import { z } from "zod";

export const printSchema = z.object({
  total_paise: z.number().int().nonnegative(),
  payment_mode: z.enum(["cash", "upi", "card"]),
  offline_token: z.string().optional(),
  items: z.array(z.object({
    item_id: z.string().uuid(),
    variant_id: z.string().uuid(),
    item_name: z.string().trim().min(1),
    variant_label: z.string().trim().min(1),
    price_paise: z.number().int().positive(),
    quantity: z.number().int().positive()
  })).min(1)
});

export type PrintPayload = z.infer<typeof printSchema>;
