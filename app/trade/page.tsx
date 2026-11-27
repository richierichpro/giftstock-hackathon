import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/app/_components/client";
import { BottomNav, TopBar } from "@/app/_components/nav";
import { AssetBadge, buttonClass, Notice, Screen, stagger } from "@/app/_components/ui";
import { getProfile, requireUser } from "@/lib/auth";
import { chainLabel, FEATURED_ASSETS, findGiftAsset, GIFT_AMOUNTS, GIFT_ASSETS } from "@/lib/gift-assets";
import { formatQty, formatUsd, toCentsFloor } from "@/lib/money";
import { getTrueMarkets } from "@/lib/truemarkets";
import { ensureTmUser, senderBalance } from "@/lib/wallet";

import { buyAction, sellAction } from "./actions";

export const metadata: Metadata = { title: "Trade" };
export const maxDuration = 120;

const ERRORS: Record<string, string> = {
  balance: "Not enough free USDC. Money set aside for unclaimed gifts can't be used here.",
  min: "True Markets' smallest order is $1.00.",
  restricted: "This asset can't be traded from your location.",
  failed: "The order didn't go through. Nothing was charged. Try again in a minute.",
  input: "Pick what to trade.",
};

export default async function TradePage(props: PageProps<"/trade">) {
  const params = await props.searchParams;
  const side = params.side === "sell" ? "sell" : "buy";
  const user = await requireUser(`/trade?side=${side}`);
  const profile = await getProfile(user);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  return (
    <Screen>
      <TopBar back="/portfolio" title={side === "buy" ? "Buy more" : "Sell"} />
      <div className="gs-in mx-5 mt-4 grid grid-cols-2 rounded-full border border-card-border bg-card p-1">
        {(["buy", "sell"] as const).map((s) => (
          <Link
            key={s}
            href={`/trade?side=${s}`}
            replace
            aria-current={s === side ? "page" : undefined}
            className={`flex h-11 items-center justify-center rounded-full text-sm font-semibold ${s === side ? "bg-ink text-white" : "text-secondary"}`}
          >
            {s === "buy" ? "Buy" : "Sell"}
          </Link>
        ))}
      </div>
      {error ? (
        <div className="mx-5 mt-4">
          <Notice tone="warn">{error}</Notice>
        </div>
      ) : null}
      {side === "buy" ? (
        <BuyForm profileId={profile.id} assetKey={typeof params.asset === "string" ? params.asset : undefined} user={user} />
      ) : (
        <SellList user={user} />
      )}
      <BottomNav active="portfolio" />
    </Screen>
  );
}

async function BuyForm({ assetKey, user }: { profileId: string; assetKey?: string; user: Awaited<ReturnType<typeof requireUser>> }) {
  const asset = findGiftAsset(assetKey) ?? GIFT_ASSETS[0];
  // The asset you came from (e.g. a Markets page) first, then the featured four.
  const choices = [asset, ...FEATURED_ASSETS.filter((a) => a.key !== asset.key)];
  const balance = await senderBalance(await getProfile(user)).catch(() => null);
  return (
    <form action={buyAction} className="flex flex-1 flex-col">
      <section className="gs-in flex flex-col gap-2.5 px-5 pt-5" style={stagger(2)}>
        <h2 className="m-0 text-[17px] font-semibold">What to buy</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {choices.map((a) => (
            <label key={a.key} className="flex cursor-pointer items-center gap-3 rounded-[18px] border border-card-border bg-card p-3.5 has-[:checked]:border-ink">
              <input type="radio" name="asset" value={a.key} defaultChecked={a.key === asset.key} className="sr-only" />
              <AssetBadge ticker={a.ticker} assetClass={a.assetClass} />
              <span className="text-[15px] font-semibold">{a.name}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="gs-in flex flex-col gap-2.5 px-5 pt-5" style={stagger(2)}>
        <h2 className="m-0 text-[17px] font-semibold">Amount</h2>
        <div className="flex gap-2">
          {GIFT_AMOUNTS.map((v) => (
            <label key={v} className="flex h-11 min-w-16 cursor-pointer items-center justify-center rounded-full border border-input-border bg-card px-[18px] text-[15px] font-semibold has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white">
              <input type="radio" name="amount" value={v} defaultChecked={v === 1} className="sr-only" />${v}
            </label>
          ))}
        </div>
        <p className="m-0 text-[13px] text-muted">
          {balance ? `${formatUsd(balance.spendableCents)} free to use (money set aside for gifts isn't included).` : "Balance unavailable right now."}
        </p>
      </section>
      <div className="gs-in mt-auto px-5 pt-6 pb-6" style={stagger(5)}>
        <SubmitButton pendingText="Buying… about 20 seconds" className={buttonClass.primary}>
          Buy now
        </SubmitButton>
      </div>
    </form>
  );
}

async function SellList({ user }: { user: Awaited<ReturnType<typeof requireUser>> }) {
  const profile = await getProfile(user);
  const portfolio = await ensureTmUser(profile)
    .then(({ tmUserId }) => getTrueMarkets().getPortfolio(tmUserId))
    .catch(() => null);
  const sellable = (portfolio?.balances ?? []).filter((b) => !b.stable && b.symbol !== "USDC" && toCentsFloor(b.value) >= 100);
  return (
    <section className="flex flex-col gap-2.5 px-5 pt-5 pb-6">
      {sellable.length === 0 ? (
        <Notice>Nothing to sell yet. Holdings worth at least $1.00 show up here (True Markets&rsquo; smallest order).</Notice>
      ) : (
        sellable.map((b) => {
          const known = GIFT_ASSETS.find((a) => a.symbol === b.symbol && a.chain === b.chain);
          return (
            <form key={b.asset_id} action={sellAction} className="flex items-center gap-3 rounded-[18px] border border-card-border bg-card p-3.5">
              <input type="hidden" name="assetId" value={b.asset_id} />
              <AssetBadge ticker={known?.ticker ?? b.symbol.slice(0, 4)} assetClass={known?.assetClass ?? "crypto"} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{known?.name ?? b.symbol}</span>
                <span className="truncate text-[13px] text-muted">
                  {formatQty(b.total)} {b.symbol} on {chainLabel(b.chain ?? "")} · {formatUsd(toCentsFloor(b.value))}
                </span>
              </span>
              <SubmitButton pendingText="Selling…" className="ml-auto min-h-11 flex-none rounded-full bg-ink px-4 text-sm font-semibold text-white">
                Sell all
              </SubmitButton>
            </form>
          );
        })
      )}
      <p className="m-0 text-[13px] text-muted">Sales go back into your balance as USDC.</p>
    </section>
  );
}
