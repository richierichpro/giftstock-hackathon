import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { giftTitle, senderEvent, timeAgo } from "@/lib/gift-view";
import type { Gift } from "@/lib/store/types";

/** One line in "Recent" / "Gifts you sent". */
export function SenderGiftRow({ gift, action }: { gift: Gift; action?: ReactNode }) {
  const ev = senderEvent(gift);
  const icon =
    ev.tone === "done" ? (
      <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-success-bg text-success">
        <Check size={18} strokeWidth={2.2} />
      </span>
    ) : ev.tone === "waiting" ? (
      <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-marigold-light text-ink">
        <Clock size={18} />
      </span>
    ) : (
      <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-page text-muted">
        <X size={18} />
      </span>
    );
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-card-border bg-card px-3.5 py-3">
      {icon}
      <Link href={`/gift/${gift.id}/share`} className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">{ev.text}</span>
        <span className="text-[13px] text-muted">
          {giftTitle(gift)}
          {gift.funded_by === "demo" ? " · judge demo" : ""}
        </span>
      </Link>
      <span className="ml-auto flex flex-none items-center gap-2 text-[13px] text-muted">
        {action ?? timeAgo(ev.when)}
      </span>
    </div>
  );
}
