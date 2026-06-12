export function formatRupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(paise / 100);
}

export function formatToken(token: number | string): string {
  if (typeof token === "string") return token;
  return `#${String(token).padStart(3, "0")}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
