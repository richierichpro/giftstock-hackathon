import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { SubmitButton } from "@/app/_components/client";
import { LogoMark, Screen, stagger } from "@/app/_components/ui";
import { SignInOptions } from "@/app/signin/options";
import { getSessionUser } from "@/lib/auth";
import { stocksAllowedIn } from "@/lib/claim";
import { assetOf, formatDate, isPastExpiry } from "@/lib/gift-view";
import { formatUsdShort } from "@/lib/money";
import { getStore, type Gift } from "@/lib/store";
import { isGiftCode } from "@/lib/wallet";

import { claimGiftAction } from "./actions";
import { GiftBox } from "./gift-box";

// A claim makes two on-chain calls; give the server action room to finish.
export const maxDuration = 120;

async function loadGift(code: string): Promise<Gift | null> {
  return isGiftCode(code) ? getStore().getGiftByCode(code) : null;
}

export async function generateMetadata(props: PageProps<"/g/[code]">): Promise<Metadata> {
  const { code } = await props.params;
  const gift = await loadGift(code);
  const title = gift ? `${gift.sender_name} sent you a gift` : "A gift on GiftStock";
  return {
    title,
    description: "A piece of the market, waiting for you. No app or crypto wallet needed.",
    openGraph: { title, description: "A piece of the market, waiting for you. No app or crypto wallet needed." },
    robots: { index: false },
  };
}

const ERRORS: Record<string, string> = {
  taken: "Someone already opened this gift.",
  own_gift: "This is your own gift. Send the link to the person it's for.",
  transfer_failed: "We couldn't move the money just now. Nothing was sent. Try again in a minute.",
  unavailable: "Something went wrong opening the gift. Nothing was charged. Try again in a minute.",
};

export default async function ClaimPage(props: PageProps<"/g/[code]">) {
  const { code } = await props.params;
  const params = await props.searchParams;
  let asUsdc = params.as === "usdc";
  const preview = params.preview === "1";
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  const gift = await loadGift(code);
  if (!gift) {
    return <DarkMessage title="This gift link doesn't work" body="Check that you copied the whole link, or ask the sender to share it again." />;
  }

  const user = await getSessionUser();
  const isRecipient = user && gift.recipient_id === user.id;
  if (isRecipient && (gift.status === "claiming" || gift.status === "completed")) redirect(`/g/${code}/opened`);

  if (gift.status === "completed" || gift.status === "claiming") {
    return <DarkMessage title="This gift has been opened" body={`${gift.recipient_name} already claimed this gift from ${gift.sender_name}.`} />;
  }
  if (gift.status === "cancelled") {
    return <DarkMessage title="This gift was cancelled" body={`${gift.sender_name} cancelled it, so the money stayed with them.`} />;
  }
  if (gift.status === "expired" || isPastExpiry(gift.expires_at)) {
    return <DarkMessage title="This gift has expired" body={`It wasn't opened by ${formatDate(gift.expires_at)}, so the money went back to ${gift.sender_name}.`} />;
  }
  if (gift.status === "failed") {
    return <DarkMessage title="This gift needs attention" body={`Something went wrong while it was being opened. Ask ${gift.sender_name} to check it.`} />;
  }

  const asset = assetOf(gift);
  const amount = formatUsdShort(gift.amount_cents);
  const country = (await headers()).get("x-vercel-ip-country");
  const stockBlocked = asset.assetClass === "stock" && !(await stocksAllowedIn(country).catch(() => true));
  if (stockBlocked) asUsdc = true;
  const ownGift = user && gift.sender_id === user.id;
  const here = `/g/${code}${asUsdc ? "?as=usdc" : ""}`;

  const toggle = (
    <Link
      href={asUsdc ? `/g/${code}` : `/g/${code}?as=usdc`}
      replace
      scroll={false}
      className="flex min-h-11 items-center justify-center text-sm font-medium text-dark-soft underline underline-offset-[3px]"
    >
      {asUsdc ? `Changed your mind? Take it as ${amount} of ${asset.name}` : `Prefer dollars? Take it as ${amount} in USDC`}
    </Link>
  );

  return (
    <Screen dark className="gs-claim">
      <header className="flex items-center gap-2.5 px-5 pt-5">
        <LogoMark />
        <span className="font-display text-[21px] font-bold tracking-[-0.02em]">GiftStock</span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-7 px-7 py-6">
        <GiftBox ticker={asUsdc ? "USDC" : asset.ticker} />
        <div className="gs-in flex flex-col items-center gap-2.5 text-center" style={stagger(3)}>
          <p className="m-0 text-sm text-dark-secondary">A gift for {gift.recipient_name}</p>
          <h1 className="m-0 font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance">
            {gift.sender_name} sent you a piece of the market
          </h1>
          {gift.note ? <p className="m-0 mt-1.5 text-base leading-normal text-dark-soft">&ldquo;{gift.note}&rdquo;</p> : null}
          <p className="m-0 mt-1 text-sm font-semibold text-marigold">{asUsdc ? `${amount} in USDC` : `${amount} of ${asset.name}`}</p>
        </div>
      </section>

      <div className="gs-in flex flex-col gap-2.5 px-5 pb-7" style={stagger(5)}>
        {error ? (
          <p role="alert" className="m-0 rounded-[14px] border border-dark-border px-4 py-3 text-sm leading-relaxed text-dark-text">
            {error}
          </p>
        ) : null}

        {preview ? (
          <p className="m-0 rounded-[14px] border border-dark-border px-4 py-3 text-center text-sm text-dark-soft">
            This is a preview of what {gift.recipient_name} sees.{" "}
            <Link href={`/gift/${gift.id}/share`} className="font-semibold text-dark-text underline underline-offset-[3px]">
              Back to your gift
            </Link>
          </p>
        ) : ownGift ? (
          <p className="m-0 rounded-[14px] border border-dark-border px-4 py-3 text-center text-sm text-dark-soft">
            This is your gift to {gift.recipient_name}.{" "}
            <Link href={`/gift/${gift.id}/share`} className="font-semibold text-dark-text underline underline-offset-[3px]">
              Share the link
            </Link>
          </p>
        ) : user ? (
          <form action={claimGiftAction} className="flex flex-col gap-2.5">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="as" value={asUsdc ? "usdc" : "asset"} />
            <SubmitButton
              pendingText="Opening your gift… about 20 seconds"
              className="gs-press flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-marigold text-base font-semibold text-ink disabled:opacity-80"
            >
              Open my gift
            </SubmitButton>
            <p className="m-0 text-center text-[13px] text-dark-secondary">Signed in as {user.email ?? user.name}</p>
          </form>
        ) : (
          <SignInOptions next={here} dark />
        )}

        {stockBlocked ? (
          <p className="m-0 text-center text-[13px] leading-snug text-dark-soft">
            Tokenized stocks aren&rsquo;t available where you are, so this gift arrives as {amount} in USDC.
          </p>
        ) : preview || ownGift ? null : (
          toggle
        )}

        <p className="m-0 mt-2 flex items-center justify-center gap-2 text-center text-[13px] text-dark-secondary">
          <Lock size={16} aria-hidden="true" />
          No crypto wallet or app needed. We set it up for you.
        </p>
      </div>
    </Screen>
  );
}

function DarkMessage({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <Screen dark>
      <header className="flex items-center gap-2.5 px-5 pt-5">
        <LogoMark />
        <span className="font-display text-[21px] font-bold tracking-[-0.02em]">GiftStock</span>
      </header>
      <section className="gs-in flex flex-1 flex-col justify-center gap-3 px-7">
        <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-[-0.03em]">{title}</h1>
        <p className="m-0 text-base leading-normal text-dark-soft">{body}</p>
        {children}
      </section>
      <div className="px-5 pb-7">
        <Link href="/" className="gs-press flex h-14 items-center justify-center rounded-2xl border border-dark-border text-base font-semibold text-dark-text">
          Send a gift of your own
        </Link>
      </div>
    </Screen>
  );
}
