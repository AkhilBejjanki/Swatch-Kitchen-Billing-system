import type { AuthUser, CartLine, Category, DailyReport, Order, PaymentMode } from "../types";

const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
const printUrl = import.meta.env.VITE_PRINT_URL as string | undefined;

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

function requireEnv(value: string | undefined, name: string): string {
  if (!value) throw new ApiError(`${name} is not configured`, 500);
  return value.replace(/\/$/, "");
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error ?? response.statusText;
  } catch {
    return response.statusText;
  }
}

export async function apiRequest<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${requireEnv(apiUrl, "VITE_API_URL")}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    }
  });
  if (!response.ok) throw new ApiError(await parseError(response), response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function login(email: string, password: string) {
  return apiRequest<{ token: string; user: AuthUser; expiresIn: string }>("/api/auth/login", null, {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export function fetchMenu(token: string, all: boolean): Promise<Category[]> {
  return apiRequest<Category[]>(all ? "/api/menu/all" : "/api/menu", token);
}

export function fetchOrders(token: string, date: string): Promise<Order[]> {
  return apiRequest<Order[]>(`/api/orders?date=${encodeURIComponent(date)}`, token);
}

export function fetchDailyReport(token: string, date: string): Promise<DailyReport> {
  return apiRequest<DailyReport>(`/api/reports/daily?date=${encodeURIComponent(date)}`, token);
}

export async function checkPrintServer(): Promise<{ ok: boolean; service: string }> {
  const response = await fetch(`${requireEnv(printUrl, "VITE_PRINT_URL")}/health`);
  if (!response.ok) {
    throw new ApiError("Printer server not running. Please restart the laptop or contact support.", response.status);
  }
  return (await response.json()) as { ok: boolean; service: string };
}

export async function printOrder(
  token: string,
  payload: { total_paise: number; payment_mode: PaymentMode; items: CartLine[]; offline_token?: string }
): Promise<{ order_id?: string; token_number: number | string; created_at: string }> {
  let response: Response;
  try {
    response = await fetch(`${requireEnv(printUrl, "VITE_PRINT_URL")}/print`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new ApiError("Printer server not running. Please restart the laptop or contact support.", 0);
  }

  if (!response.ok) {
    const message = await parseError(response);
    if (message.toLowerCase().includes("printer not found")) {
      throw new ApiError("Printer not found. Check USB connection.", response.status);
    }
    if (response.status === 0) {
      throw new ApiError("Printer server not running. Please restart the laptop or contact support.", response.status);
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as { order_id?: string; token_number: number | string; created_at: string };
}
