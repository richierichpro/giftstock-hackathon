/**
 * Money helpers. Amounts we store are whole US cents (integers), so there's no floating-point
 * drift in balances or reservations. True Markets takes and returns decimal strings.
 */

/** Decimal string or number of dollars -> cents, rounded down (never overstate a balance). */
export function toCentsFloor(value: string | number | null | undefined): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n * 100 + 1e-6);
}

/** Cents -> "5.00", the form True Markets expects for a USD quantity. */
export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Cents -> "$5.00". */
export function formatUsd(cents: number): string {
  const s = centsToDecimal(cents);
  return s.startsWith("-") ? `-$${s.slice(1)}` : `$${s}`;
}

/** Cents -> "$5" when whole, "$5.20" otherwise. For headlines like "$5 of Apple". */
export function formatUsdShort(cents: number): string {
  return cents % 100 === 0 ? `$${cents / 100}` : formatUsd(cents);
}

/**
 * Extra USDC set aside with each gift to cover True Markets' swap fee (about 0.2% when we tested),
 * in case it's charged on top of the purchase. 0.3% rounded up, at least 1 cent.
 */
export function feeBufferCents(amountCents: number): number {
  return Math.max(1, Math.ceil(amountCents * 0.003));
}

/** Short quantity for display: up to 6 significant decimals, no trailing zeros. */
export function formatQty(qty: string | number): string {
  const n = Number(qty);
  if (!Number.isFinite(n)) return String(qty);
  if (n === 0) return "0";
  const digits = n >= 1 ? 4 : Math.min(10, 2 - Math.floor(Math.log10(n)) + 3);
  return n.toFixed(digits).replace(/\.?0+$/, "");
}
