import { ArrowLeft, ChartCandlestick, ChartLine, Gift, House, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const tabs = [
  { key: "home", href: "/", label: "Home", Icon: House },
  { key: "markets", href: "/markets", label: "Markets", Icon: ChartCandlestick },
  { key: "send", href: "/gift/new", label: "Send", Icon: Gift },
  { key: "portfolio", href: "/portfolio", label: "Portfolio", Icon: ChartLine },
] as const;

export function BottomNav({ active }: { active: (typeof tabs)[number]["key"] }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 mt-auto grid grid-cols-4 border-t border-card-border bg-card px-3 pt-2 pb-[max(26px,env(safe-area-inset-bottom))]"
    >
      {tabs.map(({ key, href, label, Icon }) => {
        const current = key === active;
        return (
          <Link
            key={key}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`gs-press flex min-h-12 flex-col items-center justify-center gap-1 text-xs ${
              current ? "font-semibold text-ink" : "font-medium text-muted"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-300 ${current ? "bg-marigold-light" : ""}`}
            >
              <Icon size={22} strokeWidth={2} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Back (or close) button, centered title, empty right slot. */
export function TopBar({
  back = "/",
  title,
  close = false,
  right,
}: {
  back?: string;
  title?: string;
  close?: boolean;
  right?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[44px_1fr_44px] items-center px-3 pt-4">
      <Link
        href={back}
        aria-label={close ? "Close" : "Back"}
        className="gs-press flex h-11 w-11 items-center justify-center rounded-full"
      >
        {close ? <X size={22} aria-hidden="true" /> : <ArrowLeft size={22} aria-hidden="true" />}
      </Link>
      {title ? <h1 className="m-0 text-center text-[17px] font-semibold">{title}</h1> : <span />}
      <span className="flex justify-end">{right}</span>
    </header>
  );
}

/** The round account button with the person's initial. */
export function AccountButton({ name }: { name: string }) {
  return (
    <Link
      href="/account"
      aria-label="Your account"
      className="gs-press gs-lift flex h-11 w-11 items-center justify-center rounded-full border border-card-border bg-card text-[15px] font-semibold"
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </Link>
  );
}
