"use client";

import { Gift } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";

import { SubmitButton } from "@/app/_components/client";
import { buttonClass, Notice, Row, Rows, stagger } from "@/app/_components/ui";
import { createGiftAction, type ComposeState } from "@/app/gift/actions";
import { GIFT_AMOUNTS, type GiftAsset } from "@/lib/gift-assets";
import { feeBufferCents, formatUsd } from "@/lib/money";

export function ComposeForm({ asset, spendableCents }: { asset: GiftAsset; spendableCents: number | null }) {
  const [state, action] = useActionState<ComposeState, FormData>(createGiftAction, {});
  const [amount, setAmount] = useState<number>(state.values?.amount ?? 5);
  const [recipient, setRecipient] = useState(state.values?.recipient ?? "");

  const amountCents = amount * 100;
  const holdCents = amountCents + feeBufferCents(amountCents);
  const short = spendableCents !== null && spendableCents < holdCents;
  const who = recipient.trim() || "they";

  return (
    <form action={action} className="flex flex-1 flex-col">
      <input type="hidden" name="asset" value={asset.key} />
      <input type="hidden" name="amount" value={amount} />

      <section className="gs-in flex flex-col items-center gap-3.5 px-5 pt-[26px]">
        <p id="amount-label" className="m-0 text-[13px] text-muted">
          Gift amount
        </p>
        <p className="m-0 font-display text-[72px] leading-none font-bold tracking-[-0.04em] tabular-nums" aria-live="polite">
          {/* A new key each time, so the number pops when the amount changes. */}
          <span key={amount} className="gs-pop inline-block">
            ${amount}
          </span>
        </p>
        <div role="group" aria-labelledby="amount-label" className="flex gap-2">
          {GIFT_AMOUNTS.map((v) => {
            const selected = v === amount;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={selected}
                onClick={() => setAmount(v)}
                className={`gs-press h-11 min-w-16 rounded-full border px-[18px] text-[15px] font-semibold ${
                  selected ? "border-ink bg-ink text-white" : "border-input-border bg-card text-ink"
                }`}
              >
                ${v}
              </button>
            );
          })}
        </div>
      </section>

      <section className="gs-in flex flex-col gap-3.5 px-5 pt-[26px]" style={stagger(2)}>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="gift-to" className="text-[13px] font-semibold">
            Who&rsquo;s it for?
          </label>
          <input
            id="gift-to"
            name="recipient"
            required
            maxLength={40}
            autoComplete="off"
            placeholder="Their first name"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="h-[52px] rounded-[14px] border border-input-border bg-card px-4 text-base transition-colors focus:border-ink"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="gift-note" className="text-[13px] font-semibold">
            Add a note
          </label>
          <input
            id="gift-note"
            name="note"
            maxLength={140}
            autoComplete="off"
            placeholder="Happy birthday!"
            defaultValue={state.values?.note ?? ""}
            className="h-[52px] rounded-[14px] border border-input-border bg-card px-4 text-base transition-colors focus:border-ink"
          />
        </div>
      </section>

      <div className="gs-in mx-5 mt-5 flex flex-col gap-2" style={stagger(4)}>
        <Rows>
          <Row label="Set aside from your balance">{formatUsd(holdCents)}</Row>
          <Row label="Fees">About 4¢ network + 0.2% trading, included</Row>
          <Row label={asset.assetClass === "stock" ? "Stock is bought" : "Crypto is bought"}>
            When {who} {who === "they" ? "claim" : "claims"} it
          </Row>
        </Rows>
        <p className="m-0 px-1 text-xs leading-snug text-muted">
          Includes {formatUsd(holdCents - amountCents)} for fees: True Markets&rsquo; network fee for moving the money (about
          4¢) and the trading fee (about 0.2%). Anything left over goes to them as USDC. Nothing leaves your wallet until
          it&rsquo;s claimed.
        </p>
      </div>

      <div className="mt-auto flex flex-col gap-3 px-5 pt-5 pb-7">
        {state.error ? <Notice tone="warn">{state.error}</Notice> : null}
        {short ? (
          <Notice tone="warn">
            You have {formatUsd(spendableCents ?? 0)} ready to gift.{" "}
            <Link href="/add-money" className="font-semibold underline underline-offset-[3px]">
              Add money
            </Link>
          </Notice>
        ) : null}
        <SubmitButton pendingText="Wrapping your gift…" className={buttonClass.primary}>
          <Gift size={20} aria-hidden="true" />
          Create gift link
        </SubmitButton>
      </div>
    </form>
  );
}
