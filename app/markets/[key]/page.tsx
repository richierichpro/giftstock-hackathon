import { Gift } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { TopBar } from "@/app/_components/nav";
import { InteractiveChart } from "@/app/_components/interactive-chart";
import { ChangePill } from "@/app/_components/price-chart";
import { AssetBadge, ButtonLink, Notice, Row, Rows, Screen, stagger } from "@/app/_components/ui";
import { chainLabel, findGiftAsset, longKindLabel, type GiftAsset } from "@/lib/gift-assets";
import { CHART_RANGES, isChartRange, marketQuote, priceSeries, type ChartRange } from "@/lib/market";
import { formatPct, formatPrice } from "@/lib/money";

export async function generateMetadata(props: PageProps<"/markets/[key]">): Promise<Metadata> {
  const { key } = await props.params;
  const asset = findGiftAsset(key);
  return { title: asset ? `${asset.name} price` : "Markets" };
}

/** One asset: live price, chart, and the two things you can do with it. Public. */
export default async function AssetPage(props: PageProps<"/markets/[key]">) {
  const { key } = await props.params;
  const asset = findGiftAsset(key);
  if (!asset) notFound();
  const rangeParam = (await props.searchParams).range;
  const range: ChartRange = isChartRange(rangeParam) ? rangeParam : "7d";
  const quote = await marketQuote(asset);

  return (
    <Screen>
      <TopBar back="/markets" />

      <section className="gs-in flex items-center gap-3.5 px-5 pt-2">
        <AssetBadge ticker={asset.ticker} assetClass={asset.assetClass} size={52} />
        <div className="flex flex-col gap-0.5">
          <h1 className="m-0 text-[22px] leading-tight font-semibold tracking-[-0.01em]">{asset.name}</h1>
          <p className="m-0 text-[13px] text-muted">
            {asset.ticker} · {longKindLabel(asset)}
          </p>
        </div>
      </section>

      <section className="gs-in flex flex-col gap-4 px-5 pt-5" style={stagger(1)}>
        <Suspense key={range} fallback={<ChartLoading price={quote.price} />}>
          <Chart asset={asset} range={range} currentPrice={quote.price} />
        </Suspense>
        <nav aria-label="Chart range" className="grid grid-cols-3 gap-1 rounded-full border border-card-border bg-card p-1">
          {(Object.keys(CHART_RANGES) as ChartRange[]).map((r) => (
            <Link
              key={r}
              href={`/markets/${asset.key}?range=${r}`}
              replace
              scroll={false}
              aria-current={r === range ? "page" : undefined}
              className={`gs-press flex h-9 items-center justify-center rounded-full text-[13px] font-semibold ${
                r === range ? "bg-ink text-white" : "text-secondary hover:text-ink"
              }`}
            >
              {CHART_RANGES[r].label}
            </Link>
          ))}
        </nav>
      </section>

      <div className="gs-in mx-5 mt-5" style={stagger(3)}>
        <Rows>
          <Row label="24h change">
            <ChangePill pct={quote.change24hPct}>{quote.change24hPct != null ? formatPct(quote.change24hPct) : ""}</ChangePill>
          </Row>
          <Row label="24h high">{quote.high24h ? formatPrice(quote.high24h) : "—"}</Row>
          <Row label="24h low">{quote.low24h ? formatPrice(quote.low24h) : "—"}</Row>
          <Row label="On True Markets">{`${asset.symbol} on ${chainLabel(asset.chain)}`}</Row>
          <Row label="Smallest gift">$1</Row>
        </Rows>
      </div>

      {asset.assetClass === "stock" ? (
        <div className="gs-in mx-5 mt-3" style={stagger(4)}>
          <Notice>
            {asset.privateCompany
              ? `${asset.name} isn't listed on a stock exchange; this token tracks its private shares. `
              : ""}
            Tokenized stocks aren&rsquo;t available in some countries, including the US and UK. A friend there gets the gift
            as USDC instead.
          </Notice>
        </div>
      ) : null}

      <div className="gs-in mt-auto flex flex-col gap-2.5 px-5 pt-6 pb-7" style={stagger(5)}>
        <ButtonLink href={`/gift/new?asset=${asset.key}`}>
          <Gift size={20} aria-hidden="true" />
          Gift {asset.name}
        </ButtonLink>
        <ButtonLink href={`/trade?side=buy&asset=${asset.key}`} variant="secondary">
          Buy for yourself
        </ButtonLink>
      </div>
    </Screen>
  );
}

async function Chart({ asset, range, currentPrice }: { asset: GiftAsset; range: ChartRange; currentPrice: number | null }) {
  const points = await priceSeries(asset, range);
  if (!points) {
    return (
      <>
        <BigPrice price={currentPrice} />
        <p className="m-0 flex h-[232px] items-center justify-center rounded-[18px] border border-dashed border-card-border px-6 text-center text-sm text-muted">
          True Markets doesn&rsquo;t have enough price history for this range yet. Try another range.
        </p>
      </>
    );
  }
  return <InteractiveChart points={points} range={range} currentPrice={currentPrice} name={asset.name} />;
}

function BigPrice({ price }: { price: number | null }) {
  return (
    <span className="font-display text-[44px] leading-none font-bold tracking-[-0.035em] tabular-nums">
      {price ? formatPrice(price) : "—"}
    </span>
  );
}

/** While the chart loads: the live price at once, and a calm placeholder where the chart goes. */
function ChartLoading({ price }: { price: number | null }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <BigPrice price={price} />
        <span className="h-[19px] w-40 rounded bg-card-border motion-safe:animate-pulse" />
      </div>
      <div className="h-[232px] rounded-[18px] bg-card-border/50 motion-safe:animate-pulse" />
    </div>
  );
}
