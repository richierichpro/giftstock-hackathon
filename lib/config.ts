import "server-only";

/** Settings read from the environment, with safe defaults. No secrets here. */

function intEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
}

/** Days before an unclaimed gift expires and its money is released. */
export function expiryDays(): number {
  return intEnv("EXPIRY_DAYS", 21, 1, 90);
}

/** The public address of the app, used in gift links and sign-in redirects. No trailing slash. */
export function appUrl(): string {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

/** Which chain the USDC that funds gifts lives on. CoinDCX withdraws USDC on Base. */
export function fundingChain(): "base" | "solana" {
  return process.env.FUNDING_CHAIN?.trim().toLowerCase() === "solana" ? "solana" : "base";
}

/** Judge mode: gifts paid by the demo sponsor wallet, with hard limits. */
export interface DemoLimits {
  enabled: boolean;
  /** Required on /judge when set. Shared privately with judges. */
  accessCode: string | null;
  perGiftCents: number;
  perPerson: number;
  perDayCents: number;
  totalCents: number;
}

export function demoLimits(): DemoLimits {
  return {
    enabled: process.env.DEMO_ENABLED?.trim().toLowerCase() === "true",
    accessCode: process.env.JUDGE_ACCESS_CODE?.trim() || null,
    perGiftCents: 100,
    perPerson: 3,
    perDayCents: 1000,
    totalCents: intEnv("DEMO_TOTAL_BUDGET_USD", 25, 1, 500) * 100,
  };
}

/** The True Markets user that funds judge-mode gifts (same ref as scripts/first-trade.ts). */
export const DEMO_SPONSOR_REF = "giftstock-demo-sponsor";
