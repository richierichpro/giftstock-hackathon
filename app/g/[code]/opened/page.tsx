import { Check, LoaderCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AutoRefresh, CountUp } from "@/app/_components/client";
import { ProofLinks } from "@/app/_components/proof-links";
import { AssetBadge, ButtonLink, Confetti, Notice, Row, Rows, Screen, stagger } from "@/app/_components/ui";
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
  const moved = gift.claim_step === "transferred" || gift.claim_step === "buying";
  const steps: { label: string; state: "done" | "active" | "todo" }[] = [
    { label: "Gift unlocked for you", state: "done" },
    { label: moved ? `Money received from ${gift.sender_name}` : `Moving the money from ${gift.sender_name}`, state: moved ? "done" : "active" },
  ];
  if (gift.claim_type === "asset") {
    steps.push({ label: `Buying ${asset.name} for you on-chain`, state: moved ? "active" : "todo" });
  }
  return (
    <Screen>
      <AutoRefresh everyMs={3000} />
      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-7 text-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          <span aria-hidden="true" className="gs-ripple absolute inset-2 rounded-full border-2 border-marigold" />
          <span aria-hidden="true" className="gs-ripple absolute inset-2 rounded-full border-2 border-marigold" style={stagger(1)} />
          <span className="gs-pop relative">
            <AssetBadge ticker={asset.ticker} assetClass={asset.assetClass} size={64} />
          </span>
        </div>
        <h1 className="gs-in m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]" style={stagger(1)}>
          Unwrapping your gift
        </h1>
        <ol className="gs-in m-0 flex w-full list-none flex-col gap-3 rounded-[18px] border border-card-border bg-card p-4 text-left" style={stagger(2)}>
          {steps.map((st) => (
            <li key={st.label} className="flex items-center gap-3 text-[15px]" aria-current={st.state === "active" ? "step" : undefined}>
              {st.state === "done" ? (
                <span aria-hidden="true" className="gs-pop flex h-7 w-7 flex-none items-center justify-center rounded-full bg-success-bg text-success">
                  <Check size={16} strokeWidth={2.5} />
                </span>
              ) : st.state === "active" ? (
                <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-marigold-light">
                  <LoaderCircle size={16} className="motion-safe:animate-spin" />
                </span>
              ) : (
                <span aria-hidden="true" className="h-7 w-7 flex-none rounded-full border-2 border-divider" />
              )}
              <span className={st.state === "todo" ? "text-muted" : "font-semibold"}>{st.label}</span>
            </li>
          ))}
        </ol>
        <p className="m-0 text-[13px] text-muted" role="status" aria-live="polite">
          This usually takes under a minute. You can leave this page; it&rsquo;ll be waiting.
        </p>
      </section>
    </Screen>
  );
}

function Unwrapped({ gift }: { gift: Gift }) {
  const asset = assetOf(gift);
  const isAsset = gift.claim_type === "asset";
  const value = gift.executed_value_cents ?? gift.amount_cents;

  const fee = Number(gift.fee ?? 0);
  const fallback =
    gift.fallback_reason === "restricted"
      ? "Tokenized stocks aren't available where you are, so your gift arrived as USDC."
      : gift.fallback_reason
        ? `We couldn't buy ${asset.name} just now, so your gift arrived as USDC. You can buy later from your portfolio.`
        : null;

  return (
    <Screen>
      <section className="relative flex flex-col gap-[18px] overflow-hidden rounded-b-[32px] bg-marigold px-5 pt-9 pb-6">
        <Confetti />
        <span className="gs-pop">
          <AssetBadge ticker={isAsset ? asset.ticker : "USDC"} assetClass="stock" size={56} />
        </span>
        <div className="gs-in flex flex-col gap-2" style={stagger(2)}>
          <h1 className="m-0 font-display text-[40px] leading-[1.02] font-bold tracking-[-0.035em]">
            {isAsset ? "You own " : "You have "}
            <span className="tabular-nums">
              <CountUp cents={value} />
            </span>
            {isAsset ? ` of ${asset.name}` : " in USDC"}
          </h1>
          <p className="m-0 text-[15px] text-on-marigold">
            A gift from {gift.sender_name}
            {isAsset ? ", bought for you just now." : "."}
          </p>
        </div>
        {gift.note ? (
          <p className="gs-in m-0 rounded-[14px] bg-marigold-light px-4 py-3.5 text-[15px] leading-[1.45]" style={stagger(4)}>
            &ldquo;{gift.note}&rdquo; <span className="text-on-marigold">{gift.sender_name}</span>
          </p>
        ) : null}
      </section>

      {fallback ? (
        <div className="gs-in mx-5 mt-4" style={stagger(5)}>
          <Notice>{fallback}</Notice>
        </div>
      ) : null}

      <div className="gs-in mx-5 mt-[18px]" style={stagger(6)}>
        <Rows title="Receipt">
          <Row label="What you own">{isAsset ? `${asset.symbol} on ${chainLabel(asset.chain)}` : "USDC on Base"}</Row>
          {isAsset && gift.executed_qty ? <Row label="Amount">{`${formatQty(gift.executed_qty)} ${asset.symbol}`}</Row> : null}
          <Row label="Value">{formatUsd(value)}</Row>
          <Row label="Fees">{`Paid by ${gift.sender_name}`}</Row>
          {isAsset && fee > 0 ? <Row label="Trading fee">{`$${fee.toFixed(fee < 0.01 ? 4 : 2)}, paid by ${gift.sender_name}`}</Row> : null}
          <Row label="Status">
            <span className="gs-pop inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-[13px] font-semibold text-success" style={stagger(10)}>
              <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              Completed
            </span>
          </Row>
          <ProofLinks gift={gift} />
        </Rows>
      </div>

      <div className="gs-in mt-auto px-5 pt-4 pb-7" style={stagger(8)}>
        <ButtonLink href="/portfolio">See my portfolio</ButtonLink>
      </div>
    </Screen>
  );
}
