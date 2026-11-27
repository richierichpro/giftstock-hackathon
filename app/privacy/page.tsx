import type { Metadata } from "next";
import type { ReactNode } from "react";

import { TopBar } from "@/app/_components/nav";
import { Screen } from "@/app/_components/ui";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What GiftStock stores, who it shares it with, and why.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 text-[17px] font-semibold">{title}</h2>
      <div className="flex flex-col gap-2 text-[15px] leading-relaxed text-secondary">{children}</div>
    </section>
  );
}

/** Plain-language privacy policy. Kept in sync with what the code actually stores and sends. */
export default function PrivacyPage() {
  return (
    <Screen>
      <TopBar back="/" title="Privacy" />
      <article className="flex flex-col gap-6 px-5 pt-4 pb-10">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-[30px] leading-[1.08] font-bold tracking-[-0.03em]">Privacy</h1>
          <p className="m-0 text-[13px] text-muted">Last updated November 27, 2026</p>
          <p className="m-0 text-[15px] leading-relaxed text-secondary">
            GiftStock is a hackathon project that lets you gift a small amount of a stock or crypto with a link. This page
            says, in plain words, what we keep and why.
          </p>
        </div>

        <Section title="What we store">
          <p className="m-0">
            <strong className="text-ink">Your sign-in:</strong> your name and email address, from Google or from the email
            you sign in with.
          </p>
          <p className="m-0">
            <strong className="text-ink">Your gifts:</strong> the names and note you type, the asset and amount, and each
            gift&rsquo;s status and on-chain transaction links.
          </p>
          <p className="m-0">
            <strong className="text-ink">Your wallet:</strong> the ID and address of the wallet True Markets creates for you.
          </p>
          <p className="m-0">
            <strong className="text-ink">Country, when a gift is opened:</strong> the country your request comes from (not
            your exact location), because tokenized stocks aren&rsquo;t allowed everywhere.
          </p>
        </Section>

        <Section title="Who we share it with">
          <p className="m-0">
            <strong className="text-ink">True Markets</strong> creates your wallet and carries out transfers and purchases.
            It receives a random account ID from us, never your name or email.
          </p>
          <p className="m-0">
            <strong className="text-ink">Supabase</strong> hosts our database and sign-in, <strong className="text-ink">Vercel</strong>{" "}
            runs the app, and <strong className="text-ink">Google</strong> handles &ldquo;Continue with Google&rdquo;.
          </p>
          <p className="m-0">We don&rsquo;t sell data, show ads, or use tracking cookies. The only cookies keep you signed in.</p>
        </Section>

        <Section title="What is public">
          <p className="m-0">
            Transfers and purchases happen on the Base blockchain, where anyone can see wallet addresses and amounts. That is
            what makes them verifiable. Our Proof page lists trades without names.
          </p>
        </Section>

        <Section title="Deleting your data">
          <p className="m-0">
            You can ask us to delete your account and the data above through the GiftStock hackathon submission. Blockchain
            transactions can&rsquo;t be deleted by anyone, and money in your wallet stays yours.
          </p>
        </Section>

        <p className="m-0 text-[13px] leading-relaxed text-muted">An educational project, not financial advice.</p>
      </article>
    </Screen>
  );
}
