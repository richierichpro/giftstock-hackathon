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
  /**
   * True Markets' economic_asset_id: what the public Market Data API is keyed by. Stored here so
   * prices don't need the 2.9 MB asset catalog; if one ever stops working, the catalog is used.
   */
  priceId?: string;
}

/**
 * Every giftable asset: the 13 tokenized stocks True Markets lists on Base (each checked with a
 * live quote on 2026-11-27) and three cryptos. Names and symbols are True Markets' own.
 */
export const GIFT_ASSETS: readonly GiftAsset[] = [
  { key: "apple", priceId: "3ee17c6c-9940-452d-b7b4-a3b086f6da94", ticker: "AAPL", name: "Apple", symbol: "AAPLC", chain: "base", assetClass: "stock", featured: true },
  { key: "bitcoin", priceId: "8986365a-7a05-479d-85a9-0357b0b11e0f", ticker: "BTC", name: "Bitcoin", symbol: "CBBTC", chain: "base", assetClass: "crypto", featured: true },
  { key: "solana", priceId: "3608bc7f-abb6-4bcb-b3a9-7990adfcbccc", ticker: "SOL", name: "Solana", symbol: "SOL", chain: "solana", assetClass: "crypto", featured: true },
  { key: "ethereum", priceId: "d55cca34-5afd-494f-a943-ffe0fdc0d7b5", ticker: "ETH", name: "Ethereum", symbol: "ETH", chain: "base", assetClass: "crypto", featured: true },
  { key: "nvidia", priceId: "b58e6ba0-ecb9-492b-86c6-4aeba2b201fb", ticker: "NVDA", name: "NVIDIA", symbol: "NVDAC", chain: "base", assetClass: "stock" },
  { key: "tesla", priceId: "b019852f-b861-4667-964b-898762a4abf7", ticker: "TSLA", name: "Tesla", symbol: "TSLAC", chain: "base", assetClass: "stock" },
  { key: "microsoft", priceId: "06612c72-0dc1-4387-8143-077f50803143", ticker: "MSFT", name: "Microsoft", symbol: "MSFTC", chain: "base", assetClass: "stock" },
  { key: "amazon", priceId: "9d0be791-95c6-41c9-8cb8-7933d04548ef", ticker: "AMZN", name: "Amazon", symbol: "AMZNC", chain: "base", assetClass: "stock" },
  { key: "alphabet", priceId: "4e8e33ab-343b-4c0a-8ecc-fab83b142f22", ticker: "GOOGL", name: "Alphabet", symbol: "GOOGLC", chain: "base", assetClass: "stock" },
  { key: "meta", priceId: "ca7522b6-b929-42df-abfe-a37a288136cb", ticker: "META", name: "Meta", symbol: "METAC", chain: "base", assetClass: "stock" },
  { key: "palantir", priceId: "b25f5a97-e106-4b98-b5b1-f341b3bc0cb1", ticker: "PLTR", name: "Palantir", symbol: "PLTRC", chain: "base", assetClass: "stock" },
  { key: "micron", priceId: "288f8786-be1b-4b77-9ce9-6c79f47c0753", ticker: "MU", name: "Micron", symbol: "MUC", chain: "base", assetClass: "stock" },
  { key: "sandisk", priceId: "d06635c1-0308-41cb-a807-b580e256d7f0", ticker: "SNDK", name: "SanDisk", symbol: "SNDKC", chain: "base", assetClass: "stock" },
  { key: "strategy", priceId: "fc213911-5cc9-4cdc-a185-bca70a0cc4dd", ticker: "MSTR", name: "Strategy", symbol: "MSTRC", chain: "base", assetClass: "stock" },
  { key: "spacex", priceId: "952e41f3-320f-43c3-8ead-ad69c8d4e7a6", ticker: "SPCX", name: "SpaceX", symbol: "SPCXC", chain: "base", assetClass: "stock", privateCompany: true },
  { key: "anthropic", priceId: "d809be18-c165-40db-8425-aec10b589365", ticker: "ANTH", name: "Anthropic", symbol: "antc", chain: "base", assetClass: "stock", privateCompany: true },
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
