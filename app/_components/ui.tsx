import { BatteryFull, Signal, Wifi } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

import type { GiftAsset } from "@/lib/gift-assets";

import { DesktopQr } from "./client";
import { LogoSvg } from "./logo-art";

/** The GiftStock mark: a gift tile with its ribbon cross off to one side (see logo-art.tsx). */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="block flex-none" style={{ width: size, height: size }}>
      <LogoSvg size={size} />
    </span>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="GiftStock home">
      <LogoMark />
      <span className="font-display text-[21px] font-bold tracking-[-0.02em]">GiftStock</span>
    </Link>
  );
}

/** Round text badge: ink for stocks, marigold for crypto. No company logos. */
export function AssetBadge({
  ticker,
  assetClass,
  size = 44,
}: {
  ticker: string;
  assetClass: GiftAsset["assetClass"];
  size?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-full font-semibold tracking-[0.02em] ${
        assetClass === "stock" ? "bg-ink text-white" : "bg-marigold text-ink"
      }`}
      // Five-letter tickers (GOOGL) get slightly smaller text so they stay inside the circle.
      style={{ width: size, height: size, fontSize: (size >= 56 ? 13 : 11) - (ticker.length >= 5 ? 2 : 0) }}
    >
      {ticker}
    </span>
  );
}

/** Stagger an entrance animation (.gs-in / .gs-pop): step n waits n x 70ms. */
export function stagger(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

/**
 * Every app screen. On a phone it is simply the whole screen. On a laptop it is drawn as a phone:
 * an ink body with side buttons, a status bar with the Dynamic Island, a home indicator, and the
 * app scrolling inside it (so the bottom nav stays pinned to the phone's bottom edge), with the
 * "scan to open on your phone" QR beside it.
 */
export function Screen({ children, dark = false, className = "" }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <div className="lg:flex lg:min-h-dvh lg:items-center lg:justify-center lg:py-6">
      <div className="lg:relative lg:rounded-[58px] lg:bg-ink lg:p-[12px] lg:shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_48px_-24px_rgba(18,18,18,0.35)]">
        <PhoneButtons />
        <div
          className={`mx-auto flex min-h-dvh w-full max-w-[440px] flex-col ${
            dark ? "on-dark bg-ink text-dark-text" : "bg-page text-ink"
          } lg:h-[min(844px,calc(100dvh-72px))] lg:min-h-0 lg:w-[390px] lg:overflow-y-auto lg:rounded-[46px] lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden ${
            dark ? "lg:ring-1 lg:ring-dark-border" : ""
          } ${className}`}
        >
          <StatusBar dark={dark} />
          {children}
        </div>
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[20px] left-1/2 hidden h-[5px] w-[134px] -translate-x-1/2 rounded-full lg:block ${
            dark ? "bg-dark-text/70" : "bg-ink/80"
          }`}
        />
      </div>
      <DesktopQr />
    </div>
  );
}

/** Laptop only: the phone's status bar (time, signal, wifi, battery) and Dynamic Island. Decorative. */
function StatusBar({ dark }: { dark: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`sticky top-0 z-20 hidden h-[50px] flex-none items-center justify-between px-8 pt-1 lg:flex ${
        dark ? "bg-ink text-dark-text" : "bg-page text-ink"
      }`}
    >
      <span className="w-[54px] text-[15px] font-semibold tabular-nums">9:41</span>
      <span className="absolute top-[11px] left-1/2 h-[30px] w-[104px] -translate-x-1/2 rounded-full bg-[#050505]" />
      <span className="flex w-[54px] items-center justify-end gap-1">
        <Signal size={15} strokeWidth={2.6} />
        <Wifi size={15} strokeWidth={2.6} />
        <BatteryFull size={20} strokeWidth={2} />
      </span>
    </div>
  );
}

/** Laptop only: volume and power buttons on the phone's sides. Decorative. */
function PhoneButtons() {
  const button = "absolute hidden w-[4px] rounded-sm bg-ink lg:block";
  return (
    <>
      <span aria-hidden="true" className={`${button} top-[150px] -left-[3px] h-[34px]`} />
      <span aria-hidden="true" className={`${button} top-[205px] -left-[3px] h-[58px]`} />
      <span aria-hidden="true" className={`${button} top-[275px] -left-[3px] h-[58px]`} />
      <span aria-hidden="true" className={`${button} top-[230px] -right-[3px] h-[90px]`} />
    </>
  );
}

const primary =
  "gs-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-base font-semibold text-white disabled:opacity-60";
const secondary =
  "gs-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-input-border bg-card px-5 text-base font-semibold text-ink disabled:opacity-60";

export const buttonClass = { primary, secondary };

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  return <Link {...props} className={`${buttonClass[variant]} ${className}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[18px] border border-card-border bg-card ${className}`}>{children}</div>;
}

/** Label/value rows with dividers, as on the compose and receipt screens. */
export function Rows({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <section className="flex flex-col rounded-[18px] border border-card-border bg-card px-4 py-1">
      {title ? <h2 className="mt-3 mb-0.5 text-[15px] font-semibold">{title}</h2> : null}
      <div className="flex flex-col divide-y divide-divider">{children}</div>
    </section>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 text-sm">
      <span className="text-secondary">{label}</span>
      <span className="text-right font-semibold tabular-nums">{children}</span>
    </div>
  );
}

/** A short notice (errors, warnings). No colored left borders, per the design rules. */
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <div
      role={tone === "warn" ? "alert" : "status"}
      className={`rounded-[14px] px-4 py-3 text-sm leading-relaxed ${
        tone === "warn" ? "bg-marigold-light text-ink" : "border border-card-border bg-card text-secondary"
      }`}
    >
      {children}
    </div>
  );
}

const CONFETTI_COLORS = ["bg-ink", "bg-white", "bg-marigold-dark", "bg-ink", "bg-white", "bg-marigold-light"];

/**
 * A one-time burst of paper confetti in the brand colors. Positions come from the index (not
 * random), so server and browser render the same thing. Shown only when motion is allowed.
 */
export function Confetti({ count = 30 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const long = i % 3 === 0;
        const style = {
          left: `${(i * 37 + 5) % 100}%`,
          width: long ? 5 : 8,
          height: long ? 13 : 7,
          borderRadius: i % 4 === 0 ? 999 : 2,
          "--dx": `${((i * 53) % 90) - 45}px`,
          "--r": `${((i * 97) % 540) + 180}deg`,
          "--delay": `${(i % 8) * 60}ms`,
        } as CSSProperties;
        return <span key={i} className={`gs-confetti absolute top-0 ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`} style={style} />;
      })}
    </div>
  );
}

/**
 * A bow where the two ink ribbons cross: two teardrop loops with folds, notched tails and a knot,
 * drawn as one flat SVG in the brand colors. `top` / `right` are the horizontal ribbon's top and the
 * vertical ribbon's right offset (px) inside a relative card. It pops on after the ribbons draw.
 */
export function RibbonBow({ top, right, thickness, delay = 11 }: { top: number; right: number; thickness: number; delay?: number }) {
  const width = Math.round(thickness * 5.4);
  const height = Math.round((width * 90) / 120);
  return (
    // A zero-size point at the crossing, so the pop scales out from the knot.
    <div aria-hidden="true" className="absolute" style={{ top: top + thickness / 2, right: right + thickness / 2, width: 0, height: 0 }}>
      <div className="gs-pop absolute top-0 left-0 h-0 w-0" style={stagger(delay)}>
        <svg
          viewBox="0 0 120 90"
          width={width}
          height={height}
          className="absolute"
          style={{ left: -width / 2, top: -(height * 45) / 90, overflow: "visible" }}
        >
          {/* Tails, with a V cut at the ends */}
          <path d="M55 46 L64 51 L43 88 L39 78 L28 83 Z" fill="var(--color-ink)" />
          <path d="M65 46 L56 51 L77 88 L81 78 L92 83 Z" fill="var(--color-ink)" />
          {/* Loops */}
          <path d="M60 45 C 48 18, 6 6, 8 30 C 10 50, 40 54, 60 45 Z" fill="var(--color-ink)" />
          <path d="M60 45 C 72 18, 114 6, 112 30 C 110 50, 80 54, 60 45 Z" fill="var(--color-ink)" />
          {/* The fold inside each loop */}
          <path d="M53 41 C 44 25, 19 17, 19 31 C 19 42, 38 46, 53 41 Z" fill="var(--color-marigold)" />
          <path d="M67 41 C 76 25, 101 17, 101 31 C 101 42, 82 46, 67 41 Z" fill="var(--color-marigold)" />
          {/* Knot */}
          <rect x="51" y="35" width="18" height="19" rx="6" fill="var(--color-ink)" stroke="var(--color-marigold)" strokeWidth="3" />
        </svg>
      </div>
    </div>
  );
}
