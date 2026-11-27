import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { SenderGiftRow } from "@/app/_components/gift-row";
import { MarketingHome } from "@/app/_components/marketing";
import { AccountButton, BottomNav } from "@/app/_components/nav";
import { CountUp } from "@/app/_components/client";
import { AssetBadge, Logo, Screen, stagger } from "@/app/_components/ui";
import { firstName, getProfile, getSessionUser, type SessionUser } from "@/lib/auth";
import { FEATURED_ASSETS, GIFT_ASSETS, kindLabel } from "@/lib/gift-assets";
import { formatUsd } from "@/lib/money";
import { getStore, type Profile } from "@/lib/store";
import { senderBalance, type SenderBalance } from "@/lib/wallet";

export default async function HomePage() {
  const user = await getSessionUser();
  return user ? <SenderHome user={user} /> : <MarketingHome />;
}

async function SenderHome({ user }: { user: SessionUser }) {
  const profile = await getProfile(user);
  const recent = await getStore().listSentGifts(profile.id, 3);

  return (
    <Screen>
      <header className="flex items-center justify-between px-5 pt-5">
        <Logo />
        <AccountButton name={user.name} />
      </header>

      <section className="gs-in flex flex-col gap-1.5 px-5 pt-7">
        <p className="m-0 text-[15px] text-secondary">Hi {firstName(user.name)}</p>
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em] text-balance">
          Give someone a piece of the market
        </h1>
      </section>

      {/* The screen shows at once; the balance (a True Markets call) fills in when it arrives. */}
      <Suspense fallback={<BalanceCardShell />}>
        <LiveBalanceCard profile={profile} />
      </Suspense>

      <section id="pick" className="flex flex-col gap-3 px-5 pt-[26px]">
        <h2 className="gs-in m-0 text-[17px] font-semibold" style={stagger(2)}>
          Pick a gift
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {FEATURED_ASSETS.map((a, i) => (
            <Link
              key={a.key}
              href={`/gift/new?asset=${a.key}`}
              className="gs-pop gs-press gs-lift flex items-center gap-3 rounded-[18px] border border-card-border bg-card p-3.5"
              style={stagger(3 + i)}
            >
              <AssetBadge ticker={a.ticker} assetClass={a.assetClass} />
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{a.name}</span>
                <span className="text-[13px] text-muted">{kindLabel(a)}</span>
              </span>
            </Link>
          ))}
        </div>
        <Link
          href="/markets"
          className="gs-in flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold underline underline-offset-[3px]"
          style={stagger(7)}
        >
          See all {GIFT_ASSETS.length}, with live prices
        </Link>
      </section>

      <section className="gs-in flex flex-col gap-2.5 px-5 pt-[22px] pb-6" style={stagger(7)}>
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-[17px] font-semibold">Recent</h2>
          {recent.length > 0 ? (
            <Link href="/gifts" className="py-2 text-sm font-semibold underline underline-offset-[3px]">
              See all
            </Link>
          ) : null}
        </div>
        {recent.length === 0 ? (
          <p className="m-0 rounded-2xl border border-card-border bg-card px-3.5 py-3 text-sm text-secondary">
            No gifts yet. Pick one above. It takes about a minute.
          </p>
        ) : (
          recent.map((g) => <SenderGiftRow key={g.id} gift={g} />)
        )}
      </section>

      <BottomNav active="home" />
    </Screen>
  );
}

/** The balance, loaded from True Markets. Streams in after the rest of the home screen. */
async function LiveBalanceCard({ profile }: { profile: Profile }) {
  const balance = await senderBalance(profile).catch((err: unknown): null => {
    console.error("[home] balance", err);
    return null;
  });
  return <BalanceCard balance={balance} />;
}

/** Same card while the balance loads, with a calm placeholder where the number goes. */
function BalanceCardShell() {
  return (
    <BalanceCard balance={undefined}>
      <span aria-label="Loading balance" className="my-1.5 block h-[26px] w-28 rounded-lg bg-card-border motion-safe:animate-pulse" />
      <span className="block h-3 w-24 rounded bg-card-border motion-safe:animate-pulse" />
    </BalanceCard>
  );
}

function BalanceCard({ balance, children }: { balance: SenderBalance | null | undefined; children?: ReactNode }) {
  return (
    <section
      className="gs-in mx-5 mt-[22px] flex items-center justify-between gap-3 rounded-[20px] border border-card-border bg-card py-[18px] pr-[18px] pl-5"
      style={stagger(1)}
    >
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Gift balance</span>
        {balance === undefined ? (
          children
        ) : balance ? (
          <>
            <span className="font-display text-[32px] font-bold tracking-[-0.02em] tabular-nums">
              <CountUp cents={balance.spendableCents} />
            </span>
            <span className="text-xs text-muted">
              Held in USDC
              {balance.reservedCents > 0 ? ` · ${formatUsd(balance.reservedCents)} set aside for gifts` : ""}
            </span>
          </>
        ) : (
          <span className="text-[15px] font-semibold">Can&rsquo;t load right now</span>
        )}
      </div>
      <Link
        href="/add-money"
        className="gs-press flex h-11 flex-none items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white"
      >
        <Plus size={18} aria-hidden="true" />
        Add money
      </Link>
    </section>
  );
}
