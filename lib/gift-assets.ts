/**
 * The assets people can gift. Shared by server and client code (display data only, no secrets).
 *
 * Every listing is the True Markets DeFi (on-chain) one, so the friend's purchase has a block
 * explorer link. Stocks are the Base listings: the Solana stock tokens answered 503 in our tests
 * (docs/integration-plan.md, section 7).
 */

export type GiftAssetKey = "apple" | "bitcoin" | "solana" | "ethereum";

export interface GiftAsset {
  key: GiftAssetKey;
  /** Short text on the round badge. */
  ticker: string;
  name: string;
  /** True Markets symbol and chain used to find the listing in the catalog. */
  symbol: string;
  chain: "base" | "solana";
  assetClass: "stock" | "crypto";
}

export const GIFT_ASSETS: readonly GiftAsset[] = [
  { key: "apple", ticker: "AAPL", name: "Apple", symbol: "AAPLC", chain: "base", assetClass: "stock" },
  { key: "bitcoin", ticker: "BTC", name: "Bitcoin", symbol: "CBBTC", chain: "base", assetClass: "crypto" },
  { key: "solana", ticker: "SOL", name: "Solana", symbol: "SOL", chain: "solana", assetClass: "crypto" },
  { key: "ethereum", ticker: "ETH", name: "Ethereum", symbol: "ETH", chain: "base", assetClass: "crypto" },
];

export function findGiftAsset(key: string | null | undefined): GiftAsset | undefined {
  return GIFT_ASSETS.find((a) => a.key === key);
}

export function chainLabel(chain: string): string {
  return chain === "base" ? "Base" : chain === "solana" ? "Solana" : chain;
}

/** "Stock" / "Crypto" under the name in the picker. */
export function kindLabel(asset: GiftAsset): string {
  return asset.assetClass === "stock" ? "Stock" : "Crypto";
}

/** "Tokenized stock on Base" on the compose screen. */
export function longKindLabel(asset: GiftAsset): string {
  return asset.assetClass === "stock"
    ? `Tokenized stock on ${chainLabel(asset.chain)}`
    : `Crypto on ${chainLabel(asset.chain)}`;
}

/** Gift amounts in whole dollars. True Markets' smallest on-chain order is $1.00. */
export const GIFT_AMOUNTS = [1, 5, 10, 25] as const;
