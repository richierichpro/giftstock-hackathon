"use client";

import { ArrowRight, Check, Gift, LoaderCircle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { CountUp } from "@/app/_components/client";
import { AssetBadge, buttonClass, Confetti, Logo, LogoMark, RibbonBow, Row, Rows, stagger } from "@/app/_components/ui";
import { GiftBox } from "@/app/g/[code]/gift-box";
import { chainLabel, FEATURED_ASSETS, GIFT_AMOUNTS, kindLabel, type GiftAsset } from "@/lib/gift-assets";
import { feeBufferCents, formatUsd, formatUsdShort } from "@/lib/money";

/*
 * Demo mode: the whole gift journey with pretend money, entirely in the browser. No sign-in, no
 * database, no True Markets calls, nothing bought. Every screen says it's a demo, and the receipt
 * points to where real proof appears instead of showing made-up explorer links.
 */

type Step = "pick" | "share" | "claim" | "unwrapping" | "done";

const STEP_ORDER: Step[] = ["pick", "share", "claim", "unwrapping", "done"];

const NARRATION: Record<Step, { title: string; body: string; api: string }> = {
  pick: {
    title: "Pick a gift",
    body: "GiftStock checks your USDC balance and reserves the gift plus a small fee buffer in Postgres. Nothing moves yet.",
    api: "GET /v1/gateway/balances",
  },
  share: {
    title: "Share the link",
    body: "A 10-character link nobody can guess. You can cancel it until it's opened; after 21 days it's released back to you.",
    api: "No True Markets call: the money is only reserved",
  },
  claim: {
    title: "Your friend opens it",
    body: "They sign in with Google. True Markets creates their own wallet, and we check that tokenized stocks are allowed where they are.",
    api: "POST /v1/account/organizations/{org}/users",
  },
  unwrapping: {
    title: "Money moves, asset is bought",
    body: "A USDC transfer from your wallet to theirs, then a market buy in their wallet. Each step is saved before the next, so a retry never pays twice.",
    api: "POST /transfers → execute, then POST /orders → execute",
  },
  done: {
    title: "It's theirs",
    body: "The receipt links both transactions on Basescan, and the trade is listed on the public Proof page.",
    api: "GET /v1/gateway/orders/{id}",
  },
};

export function DemoExperience() {
  const [step, setStep] = useState<Step>("pick");
  const [assetKey, setAssetKey] = useState<GiftAsset["key"]>("apple");
  const [amount, setAmount] = useState<number>(5);
  const [to, setTo] = useState("Maya");
  const [from, setFrom] = useState("Aarav");
  const [note, setNote] = useState("Happy birthday!");
  const [opening, setOpening] = useState(false);
  const [moved, setMoved] = useState(0); // unwrapping progress: 0 moving, 1 buying, 2 done

  const asset = FEATURED_ASSETS.find((a) => a.key === assetKey) ?? FEATURED_ASSETS[0];
  const gift = { asset, amountCents: amount * 100, to: to.trim() || "Maya", from: from.trim() || "Aarav", note: note.trim() };

  // "Open my gift": the lid flies off for a moment, then unwrapping.
  useEffect(() => {
    if (!opening) return;
    const t = setTimeout(() => {
      setOpening(false);
      setMoved(0);
      setStep("unwrapping");
    }, 2200);
    return () => clearTimeout(t);
  }, [opening]);

  // Unwrapping walks through its steps on its own.
  useEffect(() => {
    if (step !== "unwrapping") return;
    const t = setTimeout(() => {
      if (moved < 2) setMoved(moved + 1);
      else setStep("done");
    }, 1300);
    return () => clearTimeout(t);
  }, [step, moved]);

  const restart = () => {
    setOpening(false);
    setMoved(0);
    setStep("pick");
  };

  let screen: ReactNode;
  if (step === "pick") {
    screen = (
      <PickScreen
        assetKey={assetKey}
        setAssetKey={setAssetKey}
        amount={amount}
        setAmount={setAmount}
        to={to}
        setTo={setTo}
        from={from}
        setFrom={setFrom}
        note={note}
        setNote={setNote}
        onCreate={() => setStep("share")}
      />
    );
  } else if (step === "share") {
    screen = <ShareScreen gift={gift} onOpen={() => setStep("claim")} onBack={() => setStep("pick")} />;
  } else if (step === "claim") {
    screen = <ClaimScreen gift={gift} opening={opening} onOpen={() => setOpening(true)} />;
  } else if (step === "unwrapping") {
    screen = <UnwrappingScreen gift={gift} moved={moved} />;
  } else {
    screen = <DoneScreen gift={gift} onRestart={restart} />;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-page text-ink">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-5 md:px-8">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="hidden rounded-full bg-marigold px-2.5 py-1 text-xs font-semibold whitespace-nowrap sm:inline">Demo mode</span>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/" className="hidden min-h-11 items-center px-3 text-sm font-medium text-secondary hover:text-ink sm:flex">
            Exit demo
          </Link>
          <Link href="/signin" className="gs-press flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold whitespace-nowrap text-white">
            Try it for real
          </Link>
        </div>
      </header>

      <p role="note" className="m-0 bg-ink px-4 py-2 text-center text-[13px] font-medium text-marigold md:hidden">
        Demo: pretend money. Nothing is bought.
      </p>

      <main className="mx-auto grid w-full max-w-[1120px] flex-1 gap-10 md:grid-cols-[1fr_400px] md:items-center md:px-8 md:py-8">
        <Narration step={step} />
        <div className="flex justify-center md:order-2">
          <div className="w-full md:w-[400px] md:rounded-[48px] md:border md:border-ink md:bg-ink md:p-[10px]">
            <div
              className="relative flex min-h-[calc(100dvh-100px)] flex-col overflow-hidden bg-page md:h-[min(800px,calc(100dvh-120px))] md:min-h-0 md:overflow-y-auto md:rounded-[38px]"
              key={step}
            >
              {screen}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Narration({ step }: { step: Step }) {
  const index = STEP_ORDER.indexOf(step);
  const n = NARRATION[step];
  return (
    <aside className="order-2 flex flex-col gap-6 px-5 pb-10 md:order-1 md:px-0 md:pb-0">
      <div className="hidden flex-col gap-3 md:flex">
        <p className="m-0 text-[13px] font-semibold tracking-[0.08em] text-muted uppercase">Demo mode</p>
        <h1 className="m-0 font-display text-[44px] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
          Watch a gift travel, with pretend money
        </h1>
        <p className="m-0 max-w-[30rem] text-[16px] leading-relaxed text-secondary">
          Click through the phone. Nothing here touches real money or True Markets. Beside each step is what the real app
          does at that moment.
        </p>
      </div>

      <ol className="m-0 flex list-none flex-col gap-0 p-0" aria-label="Demo steps">
        {STEP_ORDER.map((s, i) => {
          const state = i < index ? "done" : i === index ? "now" : "later";
          return (
            <li key={s} className="flex gap-4" aria-current={state === "now" ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[13px] font-semibold transition-colors duration-300 ${
                    state === "done" ? "bg-ink text-white" : state === "now" ? "bg-marigold text-ink" : "border border-input-border text-muted"
                  }`}
                >
                  {state === "done" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                {i < STEP_ORDER.length - 1 ? <span aria-hidden="true" className="w-px flex-1 bg-card-border" /> : null}
              </div>
              <div className="flex flex-col gap-1 pb-5">
                <span className={`text-[15px] font-semibold ${state === "later" ? "text-muted" : ""}`}>{NARRATION[s].title}</span>
                {state === "now" ? (
                  <div className="gs-in flex flex-col gap-2" aria-live="polite">
                    <p className="m-0 text-sm leading-relaxed text-secondary">{n.body}</p>
                    <code className="w-fit rounded-lg bg-card px-2 py-1 font-mono text-[12px] text-secondary ring-1 ring-card-border">
                      {n.api}
                    </code>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

interface DemoGift {
  asset: GiftAsset;
  amountCents: number;
  to: string;
  from: string;
  note: string;
}

function DemoTag({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-[0.04em] uppercase ${
        dark ? "bg-dark-border text-marigold" : "bg-marigold-light text-ink"
      }`}
    >
      Demo
    </span>
  );
}

function PickScreen(props: {
  assetKey: GiftAsset["key"];
  setAssetKey: (k: GiftAsset["key"]) => void;
  amount: number;
  setAmount: (n: number) => void;
  to: string;
  setTo: (s: string) => void;
  from: string;
  setFrom: (s: string) => void;
  note: string;
  setNote: (s: string) => void;
  onCreate: () => void;
}) {
  const holdCents = props.amount * 100 + feeBufferCents(props.amount * 100);
  const input = "h-12 w-full rounded-[14px] border border-input-border bg-card px-4 text-base transition-colors focus:border-ink";
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        props.onCreate();
      }}
    >
      <div className="flex items-center justify-between px-5 pt-5">
        <span className="text-[17px] font-semibold">Create a gift</span>
        <DemoTag />
      </div>

      <div className="gs-in grid grid-cols-2 gap-2 px-5 pt-4" role="radiogroup" aria-label="What to gift">
        {FEATURED_ASSETS.map((a) => {
          const selected = a.key === props.assetKey;
          return (
            <button
              key={a.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => props.setAssetKey(a.key)}
              className={`gs-press flex items-center gap-2.5 rounded-[16px] border p-2.5 text-left ${
                selected ? "border-ink bg-card ring-1 ring-ink" : "border-card-border bg-card"
              }`}
            >
              <AssetBadge ticker={a.ticker} assetClass={a.assetClass} size={36} />
              <span className="flex flex-col">
                <span className="text-sm font-semibold">{a.name}</span>
                <span className="text-xs text-muted">{kindLabel(a)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="gs-in flex flex-col items-center gap-3 px-5 pt-5" style={stagger(1)}>
        <p className="m-0 font-display text-[56px] leading-none font-bold tracking-[-0.04em] tabular-nums" aria-live="polite">
          <span key={props.amount} className="gs-pop inline-block">
            ${props.amount}
          </span>
        </p>
        <div role="group" aria-label="Gift amount" className="flex gap-2">
          {GIFT_AMOUNTS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === props.amount}
              onClick={() => props.setAmount(v)}
              className={`gs-press h-10 min-w-14 rounded-full border px-4 text-sm font-semibold ${
                v === props.amount ? "border-ink bg-ink text-white" : "border-input-border bg-card"
              }`}
            >
              ${v}
            </button>
          ))}
        </div>
      </div>

      <div className="gs-in grid grid-cols-2 gap-2.5 px-5 pt-5" style={stagger(2)}>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          For
          <input value={props.to} onChange={(e) => props.setTo(e.target.value)} maxLength={20} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          From
          <input value={props.from} onChange={(e) => props.setFrom(e.target.value)} maxLength={20} className={input} />
        </label>
        <label className="col-span-2 flex flex-col gap-1.5 text-[13px] font-semibold">
          Note
          <input value={props.note} onChange={(e) => props.setNote(e.target.value)} maxLength={80} className={input} />
        </label>
      </div>

      <p className="gs-in m-0 px-5 pt-3 text-xs leading-snug text-muted" style={stagger(3)}>
        For real, {formatUsd(holdCents)} would be set aside from your balance. Nothing leaves your wallet until it&rsquo;s
        opened.
      </p>

      <div className="mt-auto px-5 pt-4 pb-6">
        <button type="submit" className={buttonClass.primary}>
          <Gift size={20} aria-hidden="true" />
          Create gift link
        </button>
      </div>
    </form>
  );
}

function ShareScreen({ gift, onOpen, onBack }: { gift: DemoGift; onOpen: () => void; onBack: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between px-5 pt-5">
        <button type="button" onClick={onBack} className="min-h-11 text-sm font-semibold underline underline-offset-[3px]">
          Edit
        </button>
        <DemoTag />
      </div>
      <div className="gs-in flex flex-col gap-1.5 px-5 pt-2">
        <h2 className="m-0 font-display text-[30px] leading-[1.05] font-bold tracking-[-0.03em]">Your gift is wrapped</h2>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          Send the link to {gift.to}. They can open it in under a minute, no app or wallet needed.
        </p>
      </div>

      <div className="gs-pop relative mx-5 mt-5 h-[230px] overflow-hidden rounded-3xl bg-marigold" style={stagger(1)}>
        <div aria-hidden="true" className="gs-draw-y absolute top-0 right-[72px] bottom-0 w-[26px] bg-ink" />
        <div aria-hidden="true" className="gs-draw-x absolute top-16 right-0 left-0 h-[26px] bg-ink" />
        <RibbonBow top={64} right={72} thickness={26} />
        <div className="gs-in absolute bottom-5 left-5 flex w-[190px] flex-col gap-1 rounded-2xl bg-card p-4" style={stagger(8)}>
          <span className="text-[13px] text-muted">For {gift.to}</span>
          <span className="font-display text-[24px] leading-tight font-bold tracking-[-0.02em]">
            {formatUsdShort(gift.amountCents)} of {gift.asset.name}
          </span>
          <span className="text-[13px] text-secondary">From {gift.from}</span>
        </div>
      </div>

      <p className="gs-in m-0 mx-5 mt-4 rounded-[14px] border border-card-border bg-card px-4 py-3 text-sm text-secondary" style={stagger(4)}>
        For real, you&rsquo;d share a link like <span className="font-mono text-ink">giftstock/g/k7m2q9x4ab</span> on WhatsApp.
      </p>

      <div className="mt-auto px-5 pt-4 pb-6">
        <button type="button" onClick={onOpen} className={buttonClass.primary}>
          Open it as {gift.to}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function ClaimScreen({ gift, opening, onOpen }: { gift: DemoGift; opening: boolean; onOpen: () => void }) {
  return (
    <div className="gs-claim on-dark flex flex-1 flex-col bg-ink text-dark-text">
      <div className="flex items-center justify-between px-5 pt-5">
        <span className="flex items-center gap-2">
          <LogoMark size={22} />
          <span className="font-display text-[17px] font-bold tracking-[-0.02em]">GiftStock</span>
        </span>
        <DemoTag dark />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-4">
        <div className="origin-center scale-90">
          <GiftBox ticker={gift.asset.ticker} />
        </div>
        <div className="gs-in flex flex-col items-center gap-2 text-center" style={stagger(3)}>
          <p className="m-0 text-sm text-dark-secondary">A gift for {gift.to}</p>
          <h2 className="m-0 font-display text-[30px] leading-[1.05] font-bold tracking-[-0.03em] text-balance">
            {gift.from} sent you a piece of the market
          </h2>
          {gift.note ? <p className="m-0 text-[15px] text-dark-soft">&ldquo;{gift.note}&rdquo;</p> : null}
          <p className="m-0 text-sm font-semibold text-marigold">
            {formatUsdShort(gift.amountCents)} of {gift.asset.name}
          </p>
        </div>
      </div>
      <div className="px-5 pb-6">
        <button
          type="button"
          onClick={onOpen}
          disabled={opening}
          aria-busy={opening}
          className="gs-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-marigold text-base font-semibold text-ink disabled:opacity-80"
        >
          {opening ? (
            <>
              <LoaderCircle size={18} aria-hidden="true" className="motion-safe:animate-spin" />
              Opening your gift…
            </>
          ) : (
            "Open my gift"
          )}
        </button>
      </div>
    </div>
  );
}

function UnwrappingScreen({ gift, moved }: { gift: DemoGift; moved: number }) {
  const steps: { label: string; state: "done" | "active" | "todo" }[] = [
    { label: `Wallet set up for ${gift.to}`, state: "done" },
    { label: moved >= 1 ? `Money received from ${gift.from}` : `Moving the money from ${gift.from}`, state: moved >= 1 ? "done" : "active" },
    { label: moved >= 2 ? `${gift.asset.name} bought` : `Buying ${gift.asset.name} on-chain`, state: moved >= 2 ? "done" : moved === 1 ? "active" : "todo" },
  ];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span aria-hidden="true" className="gs-ripple absolute inset-2 rounded-full border-2 border-marigold" />
        <span aria-hidden="true" className="gs-ripple absolute inset-2 rounded-full border-2 border-marigold" style={stagger(1)} />
        <span className="gs-pop relative">
          <AssetBadge ticker={gift.asset.ticker} assetClass={gift.asset.assetClass} size={64} />
        </span>
      </div>
      <h2 className="m-0 font-display text-[30px] leading-[1.05] font-bold tracking-[-0.03em]">Unwrapping your gift</h2>
      <ol className="m-0 flex w-full list-none flex-col gap-3 rounded-[18px] border border-card-border bg-card p-4 text-left">
        {steps.map((st) => (
          <li key={st.label} className="flex items-center gap-3 text-[15px]">
            {st.state === "done" ? (
              <span aria-hidden="true" className="gs-pop flex h-7 w-7 flex-none items-center justify-center rounded-full bg-success-bg text-success">
                <Check size={16} strokeWidth={2.5} />
              </span>
            ) : st.state === "active" ? (
              <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-marigold-light">
                <LoaderCircle size={16} className="motion-safe:animate-spin" />
              </span>
            ) : (
              <span aria-hidden="true" className="h-7 w-7 flex-none rounded-full border-2 border-divider" />
            )}
            <span className={st.state === "todo" ? "text-muted" : "font-semibold"}>{st.label}</span>
          </li>
        ))}
      </ol>
      <p className="m-0 text-[13px] text-muted">Sped up for the demo. For real it takes about 20 seconds.</p>
    </div>
  );
}

function DoneScreen({ gift, onRestart }: { gift: DemoGift; onRestart: () => void }) {
  const fee = gift.amountCents * 0.002; // in cents: True Markets' ~0.2% swap fee
  return (
    <div className="flex flex-1 flex-col">
      <section className="relative flex flex-col gap-4 overflow-hidden rounded-b-[32px] bg-marigold px-5 pt-6 pb-6">
        <Confetti />
        <div className="flex items-center justify-between">
          <span className="gs-pop">
            <AssetBadge ticker={gift.asset.ticker} assetClass="stock" size={52} />
          </span>
          <DemoTag />
        </div>
        <div className="gs-in flex flex-col gap-1.5" style={stagger(2)}>
          <h2 className="m-0 font-display text-[34px] leading-[1.02] font-bold tracking-[-0.035em]">
            {gift.to} owns{" "}
            <span className="tabular-nums">
              <CountUp cents={gift.amountCents} />
            </span>{" "}
            of {gift.asset.name}
          </h2>
          <p className="m-0 text-[15px] text-on-marigold">A gift from {gift.from}, bought just now.</p>
        </div>
        {gift.note ? (
          <p className="gs-in m-0 rounded-[14px] bg-marigold-light px-4 py-3 text-[15px]" style={stagger(4)}>
            &ldquo;{gift.note}&rdquo; <span className="text-on-marigold">{gift.from}</span>
          </p>
        ) : null}
      </section>

      <div className="gs-in mx-5 mt-4" style={stagger(5)}>
        <Rows title="Receipt">
          <Row label="What they own">{`${gift.asset.symbol} on ${chainLabel(gift.asset.chain)}`}</Row>
          <Row label="Value">{formatUsd(gift.amountCents)}</Row>
          <Row label="Network fee">{`About 4¢, paid by ${gift.from}`}</Row>
          <Row label="Trading fee">{fee < 1 ? `under 1¢, paid by ${gift.from}` : `about ${formatUsd(Math.round(fee))}, paid by ${gift.from}`}</Row>
          <Row label="Status">
            <span className="rounded-full bg-marigold-light px-2.5 py-1 text-[13px] font-semibold">Demo complete</span>
          </Row>
          <p className="m-0 py-3 text-[13px] leading-snug text-muted">
            For real, links to both transactions on Basescan appear here: the USDC transfer and the purchase.
          </p>
        </Rows>
      </div>

      <div className="gs-in mt-auto flex flex-col gap-2.5 px-5 pt-4 pb-6" style={stagger(7)}>
        <Link href="/signin" className={buttonClass.primary}>
          Send a real gift
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <button type="button" onClick={onRestart} className={buttonClass.secondary}>
          <RotateCcw size={18} aria-hidden="true" />
          Replay the demo
        </button>
      </div>
    </div>
  );
}
