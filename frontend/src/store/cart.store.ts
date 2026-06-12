import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine, PaymentMode } from "../types";

interface CartState {
  lines: CartLine[];
  paymentMode: PaymentMode | null;
  addItem: (line: CartLine) => void;
  removeItem: (itemId: string, variantId: string) => void;
  updateQuantity: (itemId: string, variantId: string, quantity: number) => void;
  setPaymentMode: (paymentMode: PaymentMode) => void;
  clearCart: () => void;
  totalPaise: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      paymentMode: null,
      addItem: (line) =>
        set((state) => {
          const existing = state.lines.find((entry) => entry.item_id === line.item_id && entry.variant_id === line.variant_id);
          if (!existing) return { lines: [...state.lines, line] };
          return {
            lines: state.lines.map((entry) =>
              entry.item_id === line.item_id && entry.variant_id === line.variant_id
                ? { ...entry, quantity: entry.quantity + line.quantity }
                : entry
            )
          };
        }),
      removeItem: (itemId, variantId) =>
        set((state) => ({ lines: state.lines.filter((line) => line.item_id !== itemId || line.variant_id !== variantId) })),
      updateQuantity: (itemId, variantId, quantity) =>
        set((state) => ({
          lines: quantity <= 0
            ? state.lines.filter((line) => line.item_id !== itemId || line.variant_id !== variantId)
            : state.lines.map((line) => (line.item_id === itemId && line.variant_id === variantId ? { ...line, quantity } : line))
        })),
      setPaymentMode: (paymentMode) => set({ paymentMode }),
      clearCart: () => set({ lines: [], paymentMode: null }),
      totalPaise: () => get().lines.reduce((sum, line) => sum + line.price_paise * line.quantity, 0)
    }),
    { name: "swach-cart" }
  )
);
