import { ExternalLink } from "lucide-react";

import { isTestMoney } from "@/lib/config";
import { assetOf } from "@/lib/gift-view";
import type { Gift } from "@/lib/store/types";

function explorerName(url: string): string {
  if (url.includes("basescan")) return "Basescan";
  if (url.includes("solscan")) return "Solscan";
  return "explorer";
}

/**
 * The on-chain proof for one gift: the USDC transfer from the sender, and the purchase in the
 * friend's wallet. Each opens the public block explorer, so anyone can check it independently.
 */
export function ProofLinks({ gift }: { gift: Gift }) {
  const asset = assetOf(gift);
  const links = [
    gift.transfer_explorer_url ? { label: `USDC sent from ${gift.sender_name}`, url: gift.transfer_explorer_url } : null,
    gift.claim_type === "asset" && gift.order_explorer_url ? { label: `${asset.name} bought`, url: gift.order_explorer_url } : null,
  ].filter((l): l is { label: string; url: string } => l !== null);

  if (links.length === 0) {
    return (
      <p className="m-0 flex min-h-12 items-center text-sm text-muted">
        {isTestMoney()
          ? "Test mode: pretend trades have no block explorer links."
          : "Explorer links appear once the transactions confirm."}
      </p>
    );
  }
  return (
    <>
      {links.map((l) => (
        <a
          key={l.url}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-between gap-3 text-sm font-semibold"
        >
          <span>
            {l.label} <span className="font-normal text-muted">· view on {explorerName(l.url)}</span>
          </span>
          <ExternalLink size={18} aria-hidden="true" className="flex-none" />
        </a>
      ))}
    </>
  );
}
