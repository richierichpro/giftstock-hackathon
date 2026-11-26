import { Check, Share } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CopyButton, SubmitButton } from "@/app/_components/client";
import { TopBar } from "@/app/_components/nav";
import { ProofLinks } from "@/app/_components/proof-links";
import { ButtonLink, Rows, Screen, stagger } from "@/app/_components/ui";
import { cancelGiftAction } from "@/app/gift/actions";
import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/config";
import { assetOf, formatDate, giftTitle } from "@/lib/gift-view";
import { formatUsdShort } from "@/lib/money";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Share your gift" };

export default async function SharePage(props: PageProps<"/gift/[id]/share">) {
  const { id } = await props.params;
  const user = await requireUser(`/gift/${id}/share`);
  const gift = /^[0-9a-f-]{36}$/.test(id) ? await getStore().getGiftById(id) : null;
  if (!gift || gift.sender_id !== user.id) notFound();

  const link = `${appUrl()}/g/${gift.code}`;
  const displayLink = link.replace(/^https?:\/\//, "");
  const name = gift.recipient_name;
  const asset = assetOf(gift);
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `I sent you ${formatUsdShort(gift.amount_cents)} of ${asset.name} on GiftStock. Open it here: ${link}`,
  )}`;
  const pending = gift.status === "pending";

  return (
    <Screen>
      <TopBar back="/" close />
      <section className="gs-in flex flex-col gap-2 px-5 pt-2">
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">
          {gift.status === "completed" ? "Your gift was opened" : pending || gift.status === "claiming" ? "Your gift is wrapped" : "This gift is closed"}
        </h1>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          {gift.status === "completed"
              ? `${name} opened it. They now own ${giftTitle(gift)}.`
              : `Send this link to ${name}. They can claim it in under a minute, no app or wallet needed.`}
        </p>
      </section>

      <div className="gs-pop relative mx-5 mt-[22px] h-[250px] overflow-hidden rounded-3xl bg-marigold" style={stagger(1)}>
        <div aria-hidden="true" className="gs-draw-y absolute top-0 bottom-0 right-[72px] w-[26px] bg-ink" />
        <div aria-hidden="true" className="gs-draw-x absolute top-16 right-0 left-0 h-[26px] bg-ink" />
        <div aria-hidden="true" className="gs-pop absolute top-[57px] right-[65px] h-10 w-10 rounded-xl border-4 border-marigold bg-ink" style={stagger(11)} />
        <div className="gs-in absolute bottom-5 left-5 flex w-[200px] flex-col gap-1 rounded-2xl bg-card p-4" style={stagger(8)}>
          <span className="text-[13px] text-muted">For {name}</span>
          <span className="font-display text-[26px] leading-tight font-bold tracking-[-0.02em]">
            {formatUsdShort(gift.amount_cents)} of {asset.name}
          </span>
          <span className="text-[13px] text-secondary">From {gift.sender_name}</span>
        </div>
      </div>

      {gift.status === "completed" ? (
        <div className="gs-in mx-5 mt-5" style={stagger(4)}>
          <Rows title="On-chain proof">
            <ProofLinks gift={gift} />
          </Rows>
        </div>
      ) : null}

      {pending ? (
        <div className="gs-in mx-5 mt-5 flex flex-col gap-1.5" style={stagger(4)}>
          <label htmlFor="gift-link" className="text-[13px] font-semibold">
            Gift link
          </label>
          <div className="flex gap-2">
            <input
              id="gift-link"
              readOnly
              value={displayLink}
              className="h-[52px] min-w-0 flex-1 rounded-[14px] border border-input-border bg-card px-4 text-[15px] font-medium"
            />
            <CopyButton text={link} />
          </div>
        </div>
      ) : null}

      <div className="gs-in mt-auto flex flex-col gap-2.5 px-5 pt-6 pb-7" style={stagger(6)}>
        <div className="mb-1.5 flex flex-col items-center gap-0.5 text-center">
          {gift.status === "completed" ? (
            <p className="m-0 flex items-center gap-2 text-[13px] font-semibold text-success">
              <Check size={16} aria-hidden="true" />
              Claimed by {name}
            </p>
          ) : pending || gift.status === "claiming" ? (
            <>
              <p className="m-0 flex items-center gap-2 text-[13px] font-semibold">
                <span aria-hidden="true" className="relative flex h-2 w-2">
                  <span className="absolute inset-0 rounded-full bg-pending motion-safe:animate-ping" />
                  <span className="relative h-2 w-2 rounded-full bg-pending" />
                </span>
                {gift.status === "claiming" ? `${name} is opening it now` : `Waiting for ${name} to claim`}
              </p>
              <p className="m-0 text-[13px] text-secondary">
                Not claimed by {formatDate(gift.expires_at)}? The money is released back to you.
              </p>
            </>
          ) : (
            <p className="m-0 text-[13px] text-secondary">
              {gift.status === "cancelled" ? "You cancelled this gift." : gift.status === "expired" ? "This gift expired." : "This gift couldn't be completed."}{" "}
              The money was released back to your balance.
            </p>
          )}
        </div>

        {pending ? (
          <>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="gs-press flex h-14 items-center justify-center gap-2 rounded-2xl bg-ink text-base font-semibold text-white"
            >
              <Share size={20} aria-hidden="true" />
              Share on WhatsApp
            </a>
            <ButtonLink href={`/g/${gift.code}?preview=1`} variant="secondary">
              Preview what {name} sees
            </ButtonLink>
            <form action={cancelGiftAction} className="flex justify-center">
              <input type="hidden" name="id" value={gift.id} />
              <SubmitButton pendingText="Cancelling…" className="min-h-11 px-3 text-sm font-semibold text-secondary underline underline-offset-[3px]">
                Cancel this gift
              </SubmitButton>
            </form>
          </>
        ) : (
          <ButtonLink href="/gift/new">Send another gift</ButtonLink>
        )}
      </div>
    </Screen>
  );
}
