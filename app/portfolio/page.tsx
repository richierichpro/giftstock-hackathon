import { ArrowUpRight, ChevronRight, Gift as GiftIcon, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { CountUp } from "@/app/_components/client";
import { AccountButton, BottomNav } from "@/app/_components/nav";
import { AssetBadge, Notice, Screen, stagger } from "@/app/_components/ui";
import { getProfile, requireUser } from "@/lib/auth";
import { chainLabel, GIFT_ASSETS } from "@/lib/gift-assets";
import { giftTitle, timeAgo } from "@/lib/gift-view";
import { formatQty, formatUsd, toCentsFloor } from "@/lib/money";
import { getStore, type Gift } from "@/lib/store";
import { getTrueMarkets, type PortfolioBalance } from "@/lib/truemarkets";
import { ensureTmUser } from "@/lib/wallet";

export const metadata: Metadata = { title: "Portfolio" };

interface Holding {
  key: string;
  name: string;
  ticker: string;
  assetClass: "stock" | "crypto";
  detail: string;
  valueCents: number;
}

function toHolding(b: PortfolioBalance): Holding {
  const known = GIFT_ASSETS.find((a) => a.symbol === b.symbol && a.chain === b.chain);
  const valueCents = toCentsFloor(b.value);
  if (b.stable || b.symbol === "USDC") {
    return { key: b.asset_id, name: "US dollars", ticker: "USD", assetClass: "crypto", detail: `${b.symbol} on ${chainLabel(b.chain ?? "")}`, valueCents };
  }
  return {
    key: b.asset_id,
    name: known?.name ?? b.name ?? b.symbol,
    ticker: known?.ticker ?? b.symbol.slice(0, 4),
    assetClass: known?.assetClass ?? "crypto",
    detail: `${formatQty(b.total)} ${b.symbol} on ${chainLabel(b.chain ?? "")}`,
    valueCents,
  };
}

export default async function PortfolioPage() {
  const user = await requireUser("/portfolio");
  const profile = await getProfile(user);
  const store = getStore();

  const [portfolio, received, sent] = await Promise.all([
    ensureTmUser(profile)
      .then(({ tmUserId }) => getTrueMarkets().getPortfolio(tmUserId))
      .catch((err: unknown) => {
        console.error("[portfolio]", err);
        return null;
      }),
    store.listReceivedGifts(profile.id, 20),
    store.listSentGifts(profile.id, 20),
  ]);

  const holdings = (portfolio?.balances ?? [])
    .map(toHolding)
    .filter((h) => h.valueCents >= 1)
    .sort((a, b) => b.valueCents - a.valueCents);
  const totalCents = portfolio ? toCentsFloor(portfolio.total_usd) : 0;

  const activity = [
    ...received.filter((g) => g.status === "completed").map((g) => ({ gift: g, dir: "in" as const, at: g.claimed_at ?? g.created_at })),
    ...sent.filter((g) => g.status === "completed").map((g) => ({ gift: g, dir: "out" as const, at: g.claimed_at ?? g.created_at })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return (
    <Screen>
      <header className="flex items-center justify-between px-5 pt-5">
        <h1 className="m-0 font-display text-[28px] font-bold tracking-[-0.02em]">Portfolio</h1>
        <AccountButton name={user.name} />
      </header>

      <section className="gs-in flex flex-col gap-1 px-5 pt-[22px]">
        <span className="text-[13px] text-muted">Total value</span>
        <span className="font-display text-[52px] leading-[1.05] font-bold tracking-[-0.035em] tabular-nums">
          {portfolio ? <CountUp cents={totalCents} /> : "—"}
        </span>
        <span className="text-[13px] text-muted">
          {portfolio ? `${holdings.length} ${holdings.length === 1 ? "holding" : "holdings"}` : "Can't load your wallet right now"}
        </span>
      </section>

      <section className="gs-in grid grid-cols-3 gap-2.5 px-5 pt-5" style={stagger(1)}>
        <QuickAction href="/trade?side=buy" label="Buy more" icon={<Plus size={20} />} />
        <QuickAction href="/trade?side=sell" label="Sell" icon={<ArrowUpRight size={20} />} />
        <QuickAction href="/gift/new" label="Send a gift" icon={<GiftIcon size={20} />} accent />
      </section>

      <section className="flex flex-col gap-2.5 px-5 pt-[22px]">
        <h2 className="gs-in m-0 text-[17px] font-semibold" style={stagger(2)}>
          Holdings
        </h2>
        {holdings.length === 0 ? (
          <Notice>Nothing here yet. Gifts you open show up here.</Notice>
        ) : (
          holdings.map((h, i) => (
            <div key={h.key} className="gs-in flex items-center gap-3 rounded-[18px] border border-card-border bg-card p-3.5" style={stagger(3 + i)}>
              <AssetBadge ticker={h.ticker} assetClass={h.assetClass} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{h.name}</span>
                <span className="truncate text-[13px] text-muted">{h.detail}</span>
              </span>
              <span className="ml-auto text-[15px] font-semibold tabular-nums">{formatUsd(h.valueCents)}</span>
            </div>
          ))
        )}
      </section>

      {activity.length > 0 ? (
        <section className="gs-in flex flex-col gap-2.5 px-5 pt-[22px]" style={stagger(4 + holdings.length)}>
          <h2 className="m-0 text-[17px] font-semibold">Activity</h2>
          {activity.map(({ gift, dir, at }) => (
            <ActivityRow key={`${dir}-${gift.id}`} gift={gift} dir={dir} at={at} />
          ))}
        </section>
      ) : null}

      <Link href="/gift/new" className="group gs-press mx-5 mt-5 mb-6 flex items-center gap-3 rounded-[18px] bg-ink p-4 text-dark-text">
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold">Pass it on</span>
          <span className="text-[13px] text-dark-secondary">Send someone their first share</span>
        </span>
        <ChevronRight
          size={22}
          strokeWidth={2.2}
          aria-hidden="true"
          className="ml-auto text-marigold transition-transform duration-200 motion-safe:group-hover:translate-x-1"
        />
      </Link>

      <BottomNav active="portfolio" />
    </Screen>
  );
}

function QuickAction({ href, label, icon, accent = false }: { href: string; label: string; icon: React.ReactNode; accent?: boolean }) {
  return (
    <Link
      href={href}
      className="gs-press gs-lift flex flex-col items-center gap-2 rounded-[18px] border border-card-border bg-card py-3.5 text-[13px] font-semibold"
    >
      <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-full ${accent ? "bg-marigold" : "bg-page"}`}>
        {icon}
      </span>
      {label}
    </Link>
  );
}

function ActivityRow({ gift, dir, at }: { gift: Gift; dir: "in" | "out"; at: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-card-border bg-card px-3.5 py-3">
      <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-marigold-light">
        <GiftIcon size={18} />
      </span>
      <Link href={dir === "in" ? `/g/${gift.code}/opened` : `/gift/${gift.id}/share`} className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">{dir === "in" ? `Gift from ${gift.sender_name}` : `Gift to ${gift.recipient_name}`}</span>
        <span className="text-[13px] text-muted">
          {giftTitle(gift)} · {dir === "in" ? "claimed" : "opened"} {timeAgo(at)}
        </span>
      </Link>
      <span className="ml-auto text-sm font-semibold tabular-nums">{formatUsd(gift.executed_value_cents ?? gift.amount_cents)}</span>
    </div>
  );
}
