import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountButton, BottomNav } from "@/app/_components/nav";
import { ChangePill, Sparkline } from "@/app/_components/price-chart";
import { AssetBadge, Logo, Screen, stagger } from "@/app/_components/ui";
import { getSessionUser } from "@/lib/auth";
import { GIFT_ASSETS, kindLabel, type GiftAsset } from "@/lib/gift-assets";
import { marketQuotes, priceSeries, type MarketQuote } from "@/lib/market";
import { formatPct, formatPrice } from "@/lib/money";

export const metadata: Metadata = {
  title: "Markets",
  description: "Live prices for every stock and crypto you can gift on GiftStock, from True Markets.",
};

const GROUPS: { title: string; match: (a: GiftAsset) => boolean }[] = [
  { title: "Stocks", match: (a) => a.assetClass === "stock" && !a.privateCompany },
  { title: "Private companies", match: (a) => a.privateCompany === true },
  { title: "Crypto", match: (a) => a.assetClass === "crypto" },
];

/** Every giftable asset with its live price. Public: no sign-in needed to look. */
export default async function MarketsPage() {
  const user = await getSessionUser();
  return (
    <Screen>
      <header className="flex items-center justify-between px-5 pt-5">
        {user ? (
          <>
            <h1 className="m-0 font-display text-[28px] font-bold tracking-[-0.02em]">Markets</h1>
            <AccountButton name={user.name} />
          </>
        ) : (
          <>
            <Logo />
            <Link href="/signin" className="flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-[3px]">
              Sign in
            </Link>
          </>
        )}
      </header>

      <section className="gs-in flex flex-col gap-1.5 px-5 pt-4">
        {user ? null : <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Markets</h1>}
        <p className="m-0 text-[15px] leading-normal text-secondary">
          Everything you can gift, with live prices from True Markets. Tap one to see its chart, gift it or buy it.
        </p>
      </section>

      <Suspense fallback={<ListSkeleton />}>
        <MarketList />
      </Suspense>

      <p className="m-0 px-5 pt-2 pb-6 text-xs leading-snug text-muted">
        Prices refresh every minute. A gift is bought at the price when it&rsquo;s opened, so the amount it buys can differ
        a little from today.
      </p>

      {user ? <BottomNav active="markets" /> : null}
    </Screen>
  );
}

async function MarketList() {
  const quotes = await marketQuotes();
  const byKey = new Map(quotes.map((q) => [q.asset.key, q]));
  let i = 0;
  return (
    <>
      {GROUPS.map((g) => {
        const assets = GIFT_ASSETS.filter(g.match);
        return (
          <section key={g.title} className="flex flex-col gap-2 px-5 pt-5">
            <h2 className="gs-in m-0 text-[13px] font-semibold tracking-[0.06em] text-muted uppercase" style={stagger(i++)}>
              {g.title}
            </h2>
            <ul className="m-0 flex list-none flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card p-0 px-3.5">
              {assets.map((a) => (
                <MarketRow key={a.key} quote={byKey.get(a.key) ?? null} asset={a} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function MarketRow({ asset, quote }: { asset: GiftAsset; quote: MarketQuote | null }) {
  return (
    <li>
      <Link href={`/markets/${asset.key}`} className="flex min-h-[64px] items-center gap-3 py-2.5">
        <AssetBadge ticker={asset.ticker} assetClass={asset.assetClass} size={40} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold">{asset.name}</span>
          <span className="truncate text-[13px] text-muted">
            {asset.ticker} · {kindLabel(asset)}
          </span>
        </span>
        <span className="hidden w-[56px] flex-none min-[360px]:block">
          <Suspense fallback={null}>
            <RowSparkline asset={asset} />
          </Suspense>
        </span>
        <span className="flex flex-none flex-col items-end gap-1">
          <span className="text-[15px] font-semibold tabular-nums">{quote?.price ? formatPrice(quote.price) : "—"}</span>
          <ChangePill pct={quote?.change24hPct ?? null}>{quote?.change24hPct != null ? formatPct(quote.change24hPct) : ""}</ChangePill>
        </span>
      </Link>
    </li>
  );
}

async function RowSparkline({ asset }: { asset: GiftAsset }) {
  // The past day, so the line agrees with the 24h change pill beside it.
  const points = await priceSeries(asset, "1d");
  return points ? <Sparkline points={points} /> : null;
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading prices" className="flex flex-col gap-2 px-5 pt-5">
      <div className="h-3 w-16 rounded bg-card-border motion-safe:animate-pulse" />
      <div className="flex flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card px-3.5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex min-h-[64px] items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-card-border motion-safe:animate-pulse" />
            <div className="h-3 flex-1 rounded bg-card-border motion-safe:animate-pulse" />
            <div className="h-3 w-16 rounded bg-card-border motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
