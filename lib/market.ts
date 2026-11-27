import "server-only";

import { GIFT_ASSETS, type GiftAsset } from "@/lib/gift-assets";
import { getTrueMarkets, TrueMarketsError } from "@/lib/truemarkets";

/*
 * Live prices for the Markets screens, from True Markets' public Market Data API. Read-only: no
 * token, no money. Some answers take seconds, so results are cached briefly in memory, and a
 * failure just means "no price" or "no chart" for that asset, never a broken page.
 */

import type { PricePoint, Range } from "@/lib/chart-math";

export type { PricePoint } from "@/lib/chart-math";
export type ChartRange = Range;

// About 100–170 points per chart: enough for a smooth, detailed line.
export const CHART_RANGES: Record<ChartRange, { label: string; window: string; resolution: string }> = {
  "1d": { label: "1D", window: "1d", resolution: "15m" },
  "7d": { label: "1W", window: "7d", resolution: "1h" },
  "1m": { label: "1M", window: "1M", resolution: "6h" },
};

export interface MarketQuote {
  asset: GiftAsset;
  /** Latest price in USD, or null when True Markets has none right now. */
  price: number | null;
  /** Change over the last 24 hours, in percent. */
  change24hPct: number | null;
  high24h: number | null;
  low24h: number | null;
}

const PRICE_TTL_MS = 60_000;
const SERIES_TTL_MS = 10 * 60_000;
/** Fewer points than this isn't a chart, it's a guess; we show none. */
const MIN_POINTS = 4;

// Promises are cached, so concurrent requests for the same thing share one call.
const store = globalThis as typeof globalThis & { __giftstockMarket?: Map<string, { at: number; value: Promise<unknown> }> };
store.__giftstockMarket ??= new Map();
const memo = store.__giftstockMarket;

function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  memo.set(key, { at: Date.now(), value });
  value.catch(() => memo.delete(key));
  return value;
}

/** The economic id from True Markets' catalog (a 2.9 MB download, so only used as a fallback). */
async function catalogId(asset: GiftAsset): Promise<string | null> {
  const assets = await getTrueMarkets().listAssets({ assetClass: "crypto,stock" });
  const listing = assets.find((a) => a.symbol === asset.symbol && a.chain === asset.chain && a.venue === "defi");
  return listing?.economic_asset_id ?? null;
}

/**
 * Runs a Market Data call with the asset's stored price id. If True Markets doesn't know that id
 * (it was re-listed, say), looks the current one up in the catalog and tries once more.
 */
async function withPriceId<T>(asset: GiftAsset, call: (id: string) => Promise<T>): Promise<T | null> {
  if (asset.priceId) {
    try {
      return await call(asset.priceId);
    } catch (err) {
      // "symbol not found" means the id is unknown, worth a catalog lookup. "no price data found"
      // means the id is fine but there's no data for this range: nothing to retry.
      const unknownId = err instanceof TrueMarketsError && err.status === 404 && /symbol not found/i.test(err.message);
      if (!unknownId) throw err;
    }
  }
  const id = await catalogId(asset);
  if (!id || id === asset.priceId) return null;
  return call(id);
}

function num(v: string | undefined): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function loadQuote(asset: GiftAsset): Promise<MarketQuote> {
  const summary = await withPriceId(asset, (id) => getTrueMarkets().getPriceSummary(id));
  if (!summary) return { asset, price: null, change24hPct: null, high24h: null, low24h: null };
  const latest = summary.candles.find((c) => c.interval === "30s") ?? summary.candles[0];
  const day = summary.candles.find((c) => c.interval === "24h");
  const price = num(latest?.closePrice);
  const open = num(day?.openPrice);
  return {
    asset,
    price,
    change24hPct: price !== null && open !== null ? ((price - open) / open) * 100 : null,
    high24h: num(day?.highPrice),
    low24h: num(day?.lowPrice),
  };
}

/** Live price and 24h change for one asset. A failure shows as "no price" and isn't cached. */
export function marketQuote(asset: GiftAsset): Promise<MarketQuote> {
  return cached(`quote:${asset.key}`, PRICE_TTL_MS, () => loadQuote(asset)).catch((err: unknown) => {
    console.warn("[market] price", asset.symbol, (err as Error).message);
    return { asset, price: null, change24hPct: null, high24h: null, low24h: null };
  });
}

/** Live prices for every giftable asset, fetched in parallel. */
export function marketQuotes(): Promise<MarketQuote[]> {
  return Promise.all(GIFT_ASSETS.map((a) => marketQuote(a)));
}

// The history endpoint times out (504) when asked for many assets at once, so at most a few run
// together and the rest wait their turn.
const HISTORY_CONCURRENCY = 3;
let historyActive = 0;
const historyQueue: (() => void)[] = [];

async function withHistorySlot<T>(task: () => Promise<T>): Promise<T> {
  if (historyActive >= HISTORY_CONCURRENCY) await new Promise<void>((resolve) => historyQueue.push(resolve));
  historyActive++;
  try {
    return await task();
  } finally {
    historyActive--;
    historyQueue.shift()?.();
  }
}

/** Price points for a chart, or null when True Markets has too little history (or didn't answer). */
export function priceSeries(asset: GiftAsset, range: ChartRange): Promise<PricePoint[] | null> {
  // A failure isn't cached (cached() drops rejected promises), so the next visit tries again.
  // The resolution is part of the key, so changing CHART_RANGES never serves old, coarser data.
  return cached(`series:${asset.key}:${range}:${CHART_RANGES[range].resolution}`, SERIES_TTL_MS, async () => {
    const { window, resolution } = CHART_RANGES[range];
    const history = await withPriceId(asset, (id) =>
      withHistorySlot(() => getTrueMarkets().getPriceHistory(id, window, resolution)),
    );
    if (!history) return null;
    const points = (history.points ?? [])
      .map((p) => ({ t: p.t, price: Number(p.price) }))
      .filter((p) => Number.isFinite(p.price) && p.price > 0);
    return points.length >= MIN_POINTS ? points : null;
  }).catch((err: unknown) => {
    // Expected now and then (no history for a range, or a slow answer): the page shows "no chart".
    console.warn("[market] history", asset.symbol, range, (err as Error).message);
    return null;
  });
}

export function isChartRange(v: unknown): v is ChartRange {
  return v === "1d" || v === "7d" || v === "1m";
}

