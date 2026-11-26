"use client";

import { Check, Copy, LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { formatUsd } from "@/lib/money";

/** A form's submit button that shows progress and can't be pressed twice. */
export function SubmitButton({
  children,
  pendingText,
  className,
  name,
  value,
}: {
  children: ReactNode;
  pendingText: string;
  className: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={pending} className={className}>
      {pending ? (
        <>
          <LoaderCircle size={18} aria-hidden="true" className="flex-none motion-safe:animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked: the text is still selectable in the field next to the button.
        }
      }}
      className={`gs-press flex h-[52px] flex-none items-center gap-1.5 rounded-[14px] border px-4 text-sm font-semibold ${
        copied ? "border-success bg-success-bg text-success" : "border-input-border bg-card text-ink"
      }`}
    >
      {copied ? <Check key="done" size={18} aria-hidden="true" className="gs-pop" /> : <Copy size={18} aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

/**
 * A dollar amount that counts up from $0 when it first appears. The server renders the real
 * value, so it's correct without JavaScript and with "reduce motion" on.
 */
export function CountUp({ cents, durationMs = 900 }: { cents: number; durationMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || cents <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      el.textContent = formatUsd(Math.round(cents * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = formatUsd(cents);
    };
  }, [cents, durationMs]);
  return <span ref={ref}>{formatUsd(cents)}</span>;
}

/** Re-renders the page every few seconds while a claim finishes on-chain. */
export function AutoRefresh({ everyMs = 3000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [router, everyMs]);
  return null;
}

/** Desktop only: a QR code of the current page, to continue on a phone. */
export function DesktopQr() {
  const pathname = usePathname();
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(window.location.href, { type: "svg", margin: 0, color: { dark: "#121212", light: "#ffffff" } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [pathname]);
  if (!svg) return null;
  return (
    <aside className="fixed top-1/2 left-[calc(50%+260px)] hidden w-[180px] -translate-y-1/2 flex-col gap-3 rounded-[20px] border border-card-border bg-card p-4 xl:flex">
      <div className="aspect-square w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="m-0 text-center text-[13px] leading-snug text-secondary">GiftStock is made for phones. Scan to open this page there.</p>
    </aside>
  );
}
