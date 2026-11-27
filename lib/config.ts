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

/**
 * Which True Markets environment we talk to, decided by TM_API_BASE alone so it can't drift:
 * "uat" is True Markets' test environment, with pretend money; anything else is real money.
 */
export function tmEnvironment(): "production" | "uat" {
  const base = process.env.TM_API_BASE?.trim() || "https://api.truemarkets.co";
  try {
    return new URL(base).hostname.split(".").includes("uat") ? "uat" : "production";
  } catch {
    return "production";
  }
}

/** True when balances are pretend money (True Markets UAT). Every screen says so. */
export function isTestMoney(): boolean {
  return tmEnvironment() === "uat";
}
