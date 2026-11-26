import { Check, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AutoRefresh } from "@/app/_components/client";
import { AssetBadge, ButtonLink, Notice, Row, Rows, Screen } from "@/app/_components/ui";
import { requireUser } from "@/lib/auth";
import { advanceClaim } from "@/lib/claim";
import { chainLabel } from "@/lib/gift-assets";
import { assetOf } from "@/lib/gift-view";
import { formatQty, formatUsd } from "@/lib/money";
import { getStore, type Gift } from "@/lib/store";
import { isGiftCode } from "@/lib/wallet";

export const metadata: Metadata = { title: "Your gift" };
export const maxDuration = 60;

export default async function OpenedPage(props: PageProps<"/g/[code]/opened">) {
  const { code } = await props.params;
  if (!isGiftCode(code)) notFound();
  const user = await requireUser(`/g/${code}/opened`);
  let gift = await getStore().getGiftByCode(code);
  if (!gift) notFound();
  if (gift.recipient_id !== user.id) redirect(`/g/${code}`);

  // Still settling: nudge it forward (reads only, unless a step is free to run).
  if (gift.status === "claiming") {
    gift = await advanceClaim(gift).catch((err: unknown) => {
      console.error("[opened] advance", err);
      return gift as Gift;
    });
  }

  if (gift.status === "claiming") return <Unwrapping gift={gift} />;
  if (gift.status !== "completed") {
    return (
      <Screen>
        <section className="flex flex-1 flex-col justify-center gap-4 px-5">
          <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">This gift needs a hand</h1>
          <Notice tone="warn">
            Something went wrong while we were opening it, and we stopped before trying again so nothing gets sent twice.
            Your gift isn&rsquo;t lost. Ask {gift.sender_name} to get in touch with us.
          </Notice>
        </section>
        <div className="px-5 pb-7">
          <ButtonLink href="/portfolio">See my portfolio</ButtonLink>
        </div>
      </Screen>
    );
  }
  return <Unwrapped gift={gift} />;
}

function Unwrapping({ gift }: { gift: Gift }) {
  const asset = assetOf(gift);
  const stepText =
    gift.claim_step === "buying"
      ? `Buying ${asset.name} for you on-chain…`
      : gift.claim_step === "transferred"
        ? "Money received. Buying now…"
        : `Moving the money from ${gift.sender_name}…`;
  return (
    <Screen>
      <AutoRefresh everyMs={3000} />
      <section className="flex flex-1 flex-col items-center justify-center gap-5 px-7 text-center">
        <AssetBadge ticker={asset.ticker} assetClass={asset.assetClass} size={56} />
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">Unwrapping your gift</h1>
        <p className="m-0 text-[15px] text-secondary" role="status" aria-live="polite">
          {stepText}
        </p>
        <p className="m-0 text-[13px] text-muted">This usually takes under a minute. You can leave this page; it&rsquo;ll be waiting.</p>
      </section>
    </Screen>
  );
}

function Unwrapped({ gift }: { gift: Gift }) {
  const asset = assetOf(gift);
  const isAsset = gift.claim_type === "asset";
  const value = gift.executed_value_cents ?? gift.amount_cents;
  const headline = isAsset ? `You own ${formatUsd(value)} of ${asset.name}` : `You have ${formatUsd(value)} in USDC`;
  const explorer = (isAsset ? gift.order_explorer_url : null) ?? gift.transfer_explorer_url;
  const explorerName = explorer?.includes("solscan") ? "Solscan" : explorer?.includes("basescan") ? "Basescan" : "the block explorer";
  const fee = Number(gift.fee ?? 0);
  const fallback =
    gift.fallback_reason === "restricted"
      ? "Tokenized stocks aren't available where you are, so your gift arrived as USDC."
      : gift.fallback_reason
        ? `We couldn't buy ${asset.name} just now, so your gift arrived as USDC. You can buy later from your portfolio.`
        : null;

  return (
    <Screen>
      <section className="flex flex-col gap-[18px] rounded-b-[32px] bg-marigold px-5 pt-9 pb-6">
        {isAsset ? (
          <AssetBadge ticker={asset.ticker} assetClass="stock" size={56} />
        ) : (
          <AssetBadge ticker="USDC" assetClass="stock" size={56} />
        )}
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-[40px] leading-[1.02] font-bold tracking-[-0.035em]">{headline}</h1>
          <p className="m-0 text-[15px] text-on-marigold">
            A gift from {gift.sender_name}
            {isAsset ? ", bought for you just now." : "."}
          </p>
        </div>
        {gift.note ? (
          <p className="m-0 rounded-[14px] bg-marigold-light px-4 py-3.5 text-[15px] leading-[1.45]">
            &ldquo;{gift.note}&rdquo; <span className="text-on-marigold">{gift.sender_name}</span>
          </p>
        ) : null}
      </section>

      {fallback ? (
        <div className="mx-5 mt-4">
          <Notice>{fallback}</Notice>
        </div>
      ) : null}

      <div className="mx-5 mt-[18px]">
        <Rows title="Receipt">
          <Row label="What you own">{isAsset ? `${asset.symbol} on ${chainLabel(asset.chain)}` : "USDC on Base"}</Row>
          {isAsset && gift.executed_qty ? <Row label="Amount">{`${formatQty(gift.executed_qty)} ${asset.symbol}`}</Row> : null}
          <Row label="Value">{formatUsd(value)}</Row>
          <Row label="Network fees">$0.00, covered</Row>
          {isAsset && fee > 0 ? <Row label="Trading fee">{`$${fee.toFixed(fee < 0.01 ? 4 : 2)}, paid by ${gift.sender_name}`}</Row> : null}
          <Row label="Status">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-[13px] font-semibold text-success">
              <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              Completed
            </span>
          </Row>
          {explorer ? (
            <a href={explorer} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-between text-sm font-semibold">
              View on {explorerName}
              <ExternalLink size={18} aria-hidden="true" />
            </a>
          ) : (
            <p className="m-0 flex min-h-12 items-center text-sm text-muted">No explorer link in practice mode</p>
          )}
        </Rows>
      </div>

      <div className="mt-auto px-5 pt-4 pb-7">
        <ButtonLink href="/portfolio">See my portfolio</ButtonLink>
      </div>
    </Screen>
  );
}
