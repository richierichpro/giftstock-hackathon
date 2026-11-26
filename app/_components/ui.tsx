import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

import type { GiftAsset } from "@/lib/gift-assets";

/** The marigold square with the ink ribbon cross. */
export function LogoMark({ size = 26 }: { size?: number }) {
  const bar = Math.round((size * 4) / 26);
  const offset = Math.round((size - bar) / 2);
  return (
    <span
      aria-hidden="true"
      className="relative block flex-none overflow-hidden bg-marigold"
      style={{ width: size, height: size, borderRadius: Math.round((size * 7) / 26) }}
    >
      <span className="absolute top-0 bg-ink" style={{ left: offset, width: bar, height: size }} />
      <span className="absolute left-0 bg-ink" style={{ top: offset, width: size, height: bar }} />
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
      style={{ width: size, height: size, fontSize: size >= 56 ? 13 : 11 }}
    >
      {ticker}
    </span>
  );
}

/** Stagger an entrance animation (.gs-in / .gs-pop): step n waits n x 70ms. */
export function stagger(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

/** The 440px column every screen lives in (full width on phones). */
export function Screen({ children, dark = false, className = "" }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <div
      className={`mx-auto flex min-h-dvh w-full max-w-[440px] flex-col ${
        dark ? "on-dark bg-ink text-dark-text" : "bg-page text-ink"
      } lg:min-h-[calc(100dvh-48px)] lg:my-6 lg:rounded-[28px] lg:border lg:border-card-border lg:overflow-hidden ${className}`}
    >
      {children}
    </div>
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
