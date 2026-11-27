/**
 * The assets people can gift. Shared by server and client code (display data only, no secrets).
 *
 * Every listing is the True Markets DeFi (on-chain) one, so the friend's purchase has a block
 * explorer link. Stocks are the Base listings: the Solana stock tokens answered 503 in our tests
 * (docs/integration-plan.md, section 7).
 */

/** Stable id stored on gifts: lowercase letters, e.g. "apple". */
export type GiftAssetKey = string;

export interface GiftAsset {
  key: GiftAssetKey;
  /** Short text on the round badge. */
  ticker: string;
  name: string;
  /** True Markets symbol and chain used to find the listing in the catalog. */
  symbol: string;
  chain: "base" | "solana";
  assetClass: "stock" | "crypto";
  /** Private companies (tokenized pre-IPO shares) say so instead of "Stock". */
  privateCompany?: boolean;
  /** Shown first: on the home picker, the demo and the trade screen. */
  featured?: boolean;
}

/**
 * Every giftable asset: the 13 tokenized stocks True Markets lists on Base (each checked with a
 * live quote on 2026-11-27) and three cryptos. Names and symbols are True Markets' own.
 */
export const GIFT_ASSETS: readonly GiftAsset[] = [
  { key: "apple", ticker: "AAPL", name: "Apple", symbol: "AAPLC", chain: "base", assetClass: "stock", featured: true },
  { key: "bitcoin", ticker: "BTC", name: "Bitcoin", symbol: "CBBTC", chain: "base", assetClass: "crypto", featured: true },
  { key: "solana", ticker: "SOL", name: "Solana", symbol: "SOL", chain: "solana", assetClass: "crypto", featured: true },
  { key: "ethereum", ticker: "ETH", name: "Ethereum", symbol: "ETH", chain: "base", assetClass: "crypto", featured: true },
  { key: "nvidia", ticker: "NVDA", name: "NVIDIA", symbol: "NVDAC", chain: "base", assetClass: "stock" },
  { key: "tesla", ticker: "TSLA", name: "Tesla", symbol: "TSLAC", chain: "base", assetClass: "stock" },
  { key: "microsoft", ticker: "MSFT", name: "Microsoft", symbol: "MSFTC", chain: "base", assetClass: "stock" },
  { key: "amazon", ticker: "AMZN", name: "Amazon", symbol: "AMZNC", chain: "base", assetClass: "stock" },
  { key: "alphabet", ticker: "GOOGL", name: "Alphabet", symbol: "GOOGLC", chain: "base", assetClass: "stock" },
  { key: "meta", ticker: "META", name: "Meta", symbol: "METAC", chain: "base", assetClass: "stock" },
  { key: "palantir", ticker: "PLTR", name: "Palantir", symbol: "PLTRC", chain: "base", assetClass: "stock" },
  { key: "micron", ticker: "MU", name: "Micron", symbol: "MUC", chain: "base", assetClass: "stock" },
  { key: "sandisk", ticker: "SNDK", name: "SanDisk", symbol: "SNDKC", chain: "base", assetClass: "stock" },
  { key: "strategy", ticker: "MSTR", name: "Strategy", symbol: "MSTRC", chain: "base", assetClass: "stock" },
  { key: "spacex", ticker: "SPCX", name: "SpaceX", symbol: "SPCXC", chain: "base", assetClass: "stock", privateCompany: true },
  { key: "anthropic", ticker: "ANTH", name: "Anthropic", symbol: "antc", chain: "base", assetClass: "stock", privateCompany: true },
];

/** The four shown first (home picker, demo, trade screen). */
export const FEATURED_ASSETS: readonly GiftAsset[] = GIFT_ASSETS.filter((a) => a.featured);

export function findGiftAsset(key: string | null | undefined): GiftAsset | undefined {
  return GIFT_ASSETS.find((a) => a.key === key);
}

export function chainLabel(chain: string): string {
  return chain === "base" ? "Base" : chain === "solana" ? "Solana" : chain;
}

/** "Stock" / "Private company" / "Crypto" under the name in the picker. */
export function kindLabel(asset: GiftAsset): string {
  if (asset.privateCompany) return "Private company";
  return asset.assetClass === "stock" ? "Stock" : "Crypto";
}

/** "Tokenized stock on Base" on the compose screen. */
export function longKindLabel(asset: GiftAsset): string {
  if (asset.privateCompany) return `Tokenized private shares on ${chainLabel(asset.chain)}`;
  return asset.assetClass === "stock"
    ? `Tokenized stock on ${chainLabel(asset.chain)}`
    : `Crypto on ${chainLabel(asset.chain)}`;
}

/** Gift amounts in whole dollars. True Markets' smallest on-chain order is $1.00. */
export const GIFT_AMOUNTS = [1, 5, 10, 25] as const;
