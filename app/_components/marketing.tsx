import { ArrowRight, ArrowUpRight, Globe, Lock, Play, RotateCcw, Wallet } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { GiftBox } from "@/app/g/[code]/gift-box";

import { Logo, LogoMark, RibbonBow, stagger } from "./ui";

/*
 * The public web page for signed-out visitors: what GiftStock is, how it works, proof that the
 * money is real, and two ways in: "Try now" (the real app) and "Try the demo" (pretend money).
 * Wide on desktop, one column on phones. Ink & Marigold, no gradients, no emoji.
 */

const container = "mx-auto w-full max-w-[1120px] px-5 md:px-8";
const pillButton = "gs-press inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold";

function TryNow({ className = "" }: { className?: string }) {
  return (
    <Link href="/signin" className={`${pillButton} bg-ink text-white ${className}`}>
      Try now
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

function TryDemo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <Link
      href="/demo"
      className={`${pillButton} border ${onDark ? "border-dark-border text-dark-text" : "border-ink/20 bg-card text-ink"} ${className}`}
    >
      <Play size={16} aria-hidden="true" fill="currentColor" />
      Try the demo
    </Link>
  );
}

export function MarketingHome() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <Nav />
      <main>
        <Hero />
        <HowItWorks />
        <RealMoney />
        <UnderTheHood />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className={`${container} flex h-[72px] items-center justify-between`}>
      <Logo />
      <nav aria-label="Main" className="flex items-center gap-1 md:gap-2">
        <a href="#how" className="hidden min-h-11 items-center px-3 text-sm font-medium text-secondary hover:text-ink md:flex">
          How it works
        </a>
        <Link href="/markets" className="flex min-h-11 items-center px-3 text-sm font-medium text-secondary hover:text-ink">
          Markets
        </Link>
        <Link href="/proof" className="hidden min-h-11 items-center px-3 text-sm font-medium text-secondary hover:text-ink md:flex">
          Proof
        </Link>
        <Link href="/demo" className="hidden min-h-11 items-center px-3 text-sm font-medium text-secondary hover:text-ink sm:flex">
          Demo
        </Link>
        <Link
          href="/signin"
          className="gs-press ml-1 flex h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold whitespace-nowrap text-white"
        >
          Try now
        </Link>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className={`${container} grid items-center gap-12 pt-8 pb-16 md:grid-cols-[1.15fr_0.85fr] md:pt-16 md:pb-24`}>
      <div className="flex flex-col gap-6">
        <p className="gs-in m-0 inline-flex w-fit items-center gap-2 rounded-full border border-card-border bg-card px-3 py-1.5 text-[13px] font-medium text-secondary">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-marigold" />
          Built on the True Markets Gateway
        </p>
        <h1
          className="gs-in m-0 font-display text-[46px] leading-[0.98] font-bold tracking-[-0.045em] text-balance md:text-[76px]"
          style={stagger(1)}
        >
          Give someone a{" "}
          <span className="[box-shadow:inset_0_-0.26em_0_var(--color-marigold)]">piece of the market</span>.
        </h1>
        <p className="gs-in m-0 max-w-[34rem] text-[17px] leading-relaxed text-secondary md:text-lg" style={stagger(2)}>
          Send $1 to $25 of Apple, NVIDIA, Tesla, Bitcoin and 12 more as a link. Your friend opens it and it&rsquo;s
          theirs: their own wallet, a real on-chain purchase. No app to install, no seed phrase.
        </p>
        <div className="gs-in flex flex-wrap gap-3" style={stagger(3)}>
          <TryNow />
          <TryDemo />
        </div>
        <p className="gs-in m-0 text-[13px] text-muted" style={stagger(4)}>
          The demo uses pretend money. &ldquo;Try now&rdquo; uses real USDC on Base, from $1.
        </p>
      </div>

      <div className="gs-in flex justify-center" style={stagger(3)}>
        <PhonePreview />
      </div>
    </section>
  );
}

/** A phone showing the friend's claim screen, with the live gift box. Opens the demo. */
function PhonePreview() {
  return (
    <figure className="m-0 flex flex-col items-center gap-4">
      <Link
        href="/demo"
        aria-label="Open the demo"
        className="gs-lift block w-[290px] rounded-[46px] border border-ink bg-ink p-[10px] transition-[translate] md:w-[320px]"
      >
        <div className="on-dark flex aspect-[390/780] flex-col overflow-hidden rounded-[36px] bg-ink text-dark-text">
          <div className="flex items-center gap-2 px-5 pt-6">
            <LogoMark size={20} />
            <span className="font-display text-[16px] font-bold tracking-[-0.02em]">GiftStock</span>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-5">
            <div className="origin-center scale-[0.78]">
              <GiftBox ticker="AAPL" />
            </div>
            <div className="-mt-6 flex flex-col items-center gap-1.5 text-center">
              <span className="text-xs text-dark-secondary">A gift for Maya</span>
              <span className="font-display text-[24px] leading-[1.05] font-bold tracking-[-0.03em]">
                Aarav sent you a piece of the market
              </span>
              <span className="text-[13px] font-semibold text-marigold">$5 of Apple</span>
            </div>
          </div>
          <div className="px-5 pb-6">
            <span className="flex h-12 items-center justify-center rounded-2xl bg-marigold text-[15px] font-semibold text-ink">
              Open my gift
            </span>
          </div>
        </div>
      </Link>
      <figcaption className="text-[13px] text-muted">What your friend sees. Tap to try the demo.</figcaption>
    </figure>
  );
}

const STEPS = [
  {
    n: "01",
    title: "Pick a gift",
    body: "$1, $5, $10 or $25 of any of 16 stocks and cryptos, with live prices. Add their name and a note.",
    detail: "Your USDC is set aside, not sent.",
  },
  {
    n: "02",
    title: "Send the link",
    body: "Share it on WhatsApp or anywhere. Cancel any time before it's opened.",
    detail: "Unopened after 21 days? It's released back to you.",
  },
  {
    n: "03",
    title: "They open it",
    body: "We create their wallet and buy the asset in it, on-chain, in about 20 seconds.",
    detail: "Stocks not allowed where they live? It arrives as USDC.",
  },
];

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-6 border-t border-card-border bg-card">
      <div className={`${container} grid gap-10 py-16 md:grid-cols-[0.8fr_2fr] md:py-24`}>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[13px] font-semibold tracking-[0.08em] text-muted uppercase">How it works</p>
          <h2 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-[44px]">
            Three steps. About a minute.
          </h2>
        </div>
        <ol className="m-0 grid list-none gap-8 p-0 md:grid-cols-3 md:gap-6">
          {STEPS.map((s) => (
            <li key={s.n} className="flex flex-col gap-3 border-t-2 border-ink pt-5">
              <span className="font-display text-[15px] font-bold tabular-nums">{s.n}</span>
              <h3 className="m-0 text-xl font-semibold tracking-[-0.01em]">{s.title}</h3>
              <p className="m-0 text-[15px] leading-relaxed text-secondary">{s.body}</p>
              <p className="m-0 text-[13px] leading-snug text-muted">{s.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const FACTS = [
  { value: "$1", label: "smallest gift: True Markets' minimum order" },
  { value: "0.2%", label: "trading fee, paid by the sender" },
  { value: "~4¢", label: "network fee to move the money, set aside with the gift" },
  { value: "2", label: "public receipts per gift: the transfer and the buy" },
];

function RealMoney() {
  return (
    <section className="on-dark bg-ink text-dark-text">
      <div className={`${container} grid gap-12 py-16 md:grid-cols-2 md:items-center md:py-24`}>
        <div className="flex flex-col gap-5">
          <p className="m-0 text-[13px] font-semibold tracking-[0.08em] text-dark-secondary uppercase">Real money, shown openly</p>
          <h2 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-[48px]">
            Real trades. Public receipts.
          </h2>
          <p className="m-0 max-w-[30rem] text-[17px] leading-relaxed text-dark-soft">
            Every opened gift is two on-chain transactions: USDC from your wallet to theirs, then the purchase in their
            wallet. Both are linked on the receipt, and every trade the app has made is listed live from True Markets.
          </p>
          <Link
            href="/proof"
            className="gs-press inline-flex h-12 w-fit items-center gap-2 rounded-full bg-marigold px-6 text-[15px] font-semibold text-ink"
          >
            See every trade
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-dark-border bg-dark-border">
          {FACTS.map((f) => (
            <div key={f.value} className="flex flex-col gap-2 bg-ink p-6 md:p-7">
              <dt className="order-2 text-sm leading-snug text-dark-secondary">{f.label}</dt>
              <dd className="order-1 m-0 font-display text-[40px] leading-none font-bold tracking-[-0.03em] text-marigold md:text-[52px]">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const HOOD: { icon: ReactNode; title: string; body: string }[] = [
  {
    icon: <Wallet size={20} />,
    title: "A wallet for every person",
    body: "Each person who signs in gets their own Gateway user with EVM and Solana wallets. Our server signs; keys never reach the browser.",
  },
  {
    icon: <Lock size={20} />,
    title: "Reserved, not escrowed",
    body: "A new gift reserves its amount in Postgres under a per-sender lock. Nothing moves until it's opened, so cancelling costs nothing.",
  },
  {
    icon: <RotateCcw size={20} />,
    title: "Safe to retry",
    body: "Opening a gift runs transfer, then buy, saving each True Markets id before the next step. A retry resumes; it never pays twice.",
  },
  {
    icon: <Globe size={20} />,
    title: "Follows local rules",
    body: "Tokenized stocks are blocked in about 70 countries. We check where the friend is and switch to USDC when we must.",
  },
];

function UnderTheHood() {
  return (
    <section className={`${container} grid gap-10 py-16 md:grid-cols-[0.8fr_2fr] md:py-24`}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] font-semibold tracking-[0.08em] text-muted uppercase">Under the hood</p>
        <h2 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-[44px]">
          Built on the True Markets Gateway
        </h2>
        <a
          href="/api/health"
          className="mt-1 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold underline underline-offset-[3px]"
        >
          Live connection check
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        {HOOD.map((h) => (
          <li key={h.title} className="flex flex-col gap-3 rounded-[20px] border border-card-border bg-card p-6">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-marigold-light">
              {h.icon}
            </span>
            <h3 className="m-0 text-[17px] font-semibold">{h.title}</h3>
            <p className="m-0 text-[15px] leading-relaxed text-secondary">{h.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinalCta() {
  return (
    <section className={`${container} pb-16 md:pb-24`}>
      <div className="relative overflow-hidden rounded-[28px] bg-marigold p-8 md:px-12 md:pt-12 md:pb-[128px]">
        <div aria-hidden="true" className="gs-draw-y absolute top-0 right-[96px] bottom-0 hidden w-[26px] bg-ink md:block" />
        <div aria-hidden="true" className="absolute right-0 bottom-[50px] left-0 hidden h-[26px] md:block">
          <div className="gs-draw-x absolute inset-0 bg-ink" />
          <RibbonBow top={0} right={96} thickness={26} />
        </div>
        <div className="relative flex flex-col gap-3 md:max-w-[60%]">
          <h2 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em] md:text-[48px]">
            Send your first gift
          </h2>
          <p className="m-0 text-[17px] text-on-marigold">From $1. Takes about a minute. Or watch it work with pretend money first.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <TryNow />
            <TryDemo />
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-card-border">
      <div className={`${container} flex flex-col gap-5 py-10 md:flex-row md:items-center md:justify-between`}>
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="m-0 max-w-[34rem] text-[13px] leading-relaxed text-muted">
            Built for the True Markets &ldquo;Call for Builders&rdquo; hackathon. An educational project, not financial
            advice.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-1 text-sm font-medium text-secondary">
          <Link href="/markets" className="flex min-h-11 items-center px-3 hover:text-ink">
            Markets
          </Link>
          <Link href="/demo" className="flex min-h-11 items-center px-3 hover:text-ink">
            Demo
          </Link>
          <Link href="/proof" className="flex min-h-11 items-center px-3 hover:text-ink">
            Proof
          </Link>
          <Link href="/privacy" className="flex min-h-11 items-center px-3 hover:text-ink">
            Privacy
          </Link>
          <Link href="/signin" className="flex min-h-11 items-center px-3 hover:text-ink">
            Sign in
          </Link>
        </nav>
      </div>
    </footer>
  );
}
