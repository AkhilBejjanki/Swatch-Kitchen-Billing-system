export type UserRole = "admin" | "staff";
export type PaymentMode = "cash" | "upi" | "card";

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface Variant {
  id: string;
  item_id: string;
  label: string;
  price_paise: number;
  display_order: number;
}

export interface Item {
  id: string;
  category_id: string;
  name: string;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  variants: Variant[];
}

export interface Category {
  id: string;
  name: string;
  display_order: number;
  created_at: string;
  items: Item[];
}

export interface CartLine {
  item_id: string;
  variant_id: string;
  item_name: string;
  variant_label: string;
  price_paise: number;
  quantity: number;
}

export interface Order {
  id: string;
  token_number: number;
  order_date: string;
  total_paise: number;
  payment_mode: PaymentMode;
  created_by: string;
  created_at: string;
  order_items: CartLine[];
}

export interface DailyReport {
  total_revenue_paise: number;
  order_count: number;
  payment_mode_breakdown: Record<PaymentMode, number>;
  top_items: Array<{ item_name: string; quantity: number; revenue_paise: number }>;
  recent_orders: Order[];
}

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "warning";
  message: string;
}
