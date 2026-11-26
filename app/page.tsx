import { ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";

import { SenderGiftRow } from "@/app/_components/gift-row";
import { AccountButton, BottomNav } from "@/app/_components/nav";
import { CountUp } from "@/app/_components/client";
import { AssetBadge, ButtonLink, Logo, Screen, stagger } from "@/app/_components/ui";
import { firstName, getProfile, getSessionUser, type SessionUser } from "@/lib/auth";
import { GIFT_ASSETS, kindLabel } from "@/lib/gift-assets";
import { formatUsd } from "@/lib/money";
import { getStore } from "@/lib/store";
import { senderBalance, type SenderBalance } from "@/lib/wallet";

export default async function HomePage() {
  const user = await getSessionUser();
  return user ? <SenderHome user={user} /> : <Landing />;
}

async function SenderHome({ user }: { user: SessionUser }) {
  const profile = await getProfile(user);
  const [balance, recent] = await Promise.all([
    senderBalance(profile).catch((err: unknown): null => {
      console.error("[home] balance", err);
      return null;
    }),
    getStore().listSentGifts(profile.id, 3),
  ]);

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

      <BalanceCard balance={balance} />

      <section id="pick" className="flex flex-col gap-3 px-5 pt-[26px]">
        <h2 className="gs-in m-0 text-[17px] font-semibold" style={stagger(2)}>
          Pick a gift
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {GIFT_ASSETS.map((a, i) => (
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

function BalanceCard({ balance }: { balance: SenderBalance | null }) {
  return (
    <section
      className="gs-in mx-5 mt-[22px] flex items-center justify-between gap-3 rounded-[20px] border border-card-border bg-card py-[18px] pr-[18px] pl-5"
      style={stagger(1)}
    >
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Gift balance</span>
        {balance ? (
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

function Landing() {
  const steps = [
    { n: "1", title: "Pick a gift", body: "$1 to $25 of Apple, Bitcoin, Solana or Ethereum." },
    { n: "2", title: "Send the link", body: "On WhatsApp or anywhere. The money stays yours until it's claimed." },
    { n: "3", title: "They open it", body: "We set up their wallet and buy the asset for them, on-chain." },
  ];
  return (
    <Screen>
      <header className="flex items-center justify-between px-5 pt-5">
        <Logo />
        <Link href="/signin" className="flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-[3px]">
          Sign in
        </Link>
      </header>
      <section className="gs-in flex flex-col gap-3 px-5 pt-8">
        <h1 className="m-0 font-display text-[40px] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
          Give someone a piece of the market
        </h1>
        <p className="m-0 text-base leading-normal text-secondary">
          Gift a small amount of a real stock or crypto with a link. Your friend gets their own wallet. No app, no seed
          phrase.
        </p>
      </section>

      <HeroGift />

      <ol className="gs-in mx-5 mt-5 flex list-none flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card p-0 px-4" style={stagger(4)}>
        {steps.map((s, i) => (
          <li key={s.n} className="flex gap-3 py-3.5">
            <span
              aria-hidden="true"
              className="gs-pop flex h-7 w-7 flex-none items-center justify-center rounded-full bg-marigold text-[13px] font-semibold"
              style={stagger(6 + i * 2)}
            >
              {s.n}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{s.title}</span>
              <span className="text-sm leading-snug text-secondary">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="gs-in mt-auto flex flex-col gap-2.5 px-5 pt-8 pb-7" style={stagger(6)}>
        <ButtonLink href="/signin">Start gifting</ButtonLink>
        <Link href="/proof" className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-secondary">
          See every real trade we&rsquo;ve made
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </Screen>
  );
}

/** Landing illustration: a wrapped gift whose ribbon ties itself, with the four assets floating around. */
function HeroGift() {
  const floaters = [
    { a: GIFT_ASSETS[0], className: "top-5 left-6" },
    { a: GIFT_ASSETS[1], className: "top-[104px] left-[18%]" },
    { a: GIFT_ASSETS[2], className: "top-4 right-[30%]" },
    { a: GIFT_ASSETS[3], className: "bottom-5 right-5" },
  ];
  return (
    <div aria-hidden="true" className="gs-pop relative mx-5 mt-7 h-[170px] overflow-hidden rounded-3xl bg-marigold" style={stagger(2)}>
      <div className="gs-draw-y absolute top-0 bottom-0 right-[72px] w-[22px] bg-ink" />
      <div className="gs-draw-x absolute top-[58px] right-0 left-0 h-[22px] bg-ink" />
      <div className="gs-pop absolute top-[51px] right-[65px] h-9 w-9 rounded-xl border-4 border-marigold bg-ink" style={stagger(11)} />
      {floaters.map(({ a, className }, i) => (
        <div key={a.key} className={`absolute ${className}`}>
          <div className="gs-pop" style={stagger(5 + i)}>
            <div className="gs-bob rounded-full ring-4 ring-white" style={stagger(i)}>
              <AssetBadge ticker={a.ticker} assetClass={a.assetClass} size={48} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
