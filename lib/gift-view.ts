import { findGiftAsset, GIFT_ASSETS, type GiftAsset } from "@/lib/gift-assets";
import { formatUsdShort } from "@/lib/money";
import type { Gift } from "@/lib/store/types";

/** Display helpers for gifts. No server-only imports, so client components can use them. */

export function assetOf(gift: Pick<Gift, "asset_key">): GiftAsset {
  return findGiftAsset(gift.asset_key) ?? GIFT_ASSETS[0];
}

/** "$5 of Apple", or "$5 in USDC" for a gift taken as dollars. */
export function giftTitle(gift: Pick<Gift, "asset_key" | "amount_cents" | "claim_type" | "status">): string {
  if (gift.status === "completed" && gift.claim_type === "usdc") return `${formatUsdShort(gift.amount_cents)} in USDC`;
  return `${formatUsdShort(gift.amount_cents)} of ${assetOf(gift).name}`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export type SenderEventTone = "done" | "waiting" | "ended";

/** What the sender sees about one gift: "Rahul claimed your gift" etc. */
export function senderEvent(gift: Gift): { text: string; tone: SenderEventTone; when: string } {
  const name = gift.recipient_name;
  switch (gift.status) {
    case "completed":
      return { text: `${name} claimed your gift`, tone: "done", when: gift.claimed_at ?? gift.created_at };
    case "claiming":
      return { text: `${name} is opening your gift`, tone: "waiting", when: gift.created_at };
    case "pending":
      return { text: `Waiting for ${name}`, tone: "waiting", when: gift.created_at };
    case "cancelled":
      return { text: `You cancelled the gift to ${name}`, tone: "ended", when: gift.cancelled_at ?? gift.created_at };
    case "expired":
      return { text: `Gift to ${name} expired`, tone: "ended", when: gift.expires_at };
    case "failed":
      return { text: `Gift to ${name} needs attention`, tone: "ended", when: gift.created_at };
  }
}

export function isPastExpiry(iso: string): boolean {
  return Date.parse(iso) <= Date.now();
}
