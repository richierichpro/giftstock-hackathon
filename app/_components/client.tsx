"use client";

import { Check, Copy } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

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
      {pending ? pendingText : children}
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
      className="flex h-[52px] flex-none items-center gap-1.5 rounded-[14px] border border-input-border bg-card px-4 text-sm font-semibold text-ink"
    >
      {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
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
