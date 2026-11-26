import type { Metadata } from "next";

import { SubmitButton } from "@/app/_components/client";
import { SenderGiftRow } from "@/app/_components/gift-row";
import { BottomNav, TopBar } from "@/app/_components/nav";
import { ButtonLink, Screen } from "@/app/_components/ui";
import { cancelGiftAction } from "@/app/gift/actions";
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Gifts you sent" };

export default async function GiftsPage() {
  const user = await requireUser("/gifts");
  const gifts = await getStore().listSentGifts(user.id, 100);

  return (
    <Screen>
      <TopBar title="Gifts you sent" />
      <section className="gs-in flex flex-col gap-2.5 px-5 pt-5 pb-6">
        {gifts.length === 0 ? (
          <>
            <p className="m-0 text-[15px] text-secondary">You haven&rsquo;t sent any gifts yet.</p>
            <ButtonLink href="/gift/new">Send your first gift</ButtonLink>
          </>
        ) : (
          gifts.map((g) => (
            <SenderGiftRow
              key={g.id}
              gift={g}
              action={
                g.status === "pending" ? (
                  <form action={cancelGiftAction}>
                    <input type="hidden" name="id" value={g.id} />
                    <SubmitButton
                      pendingText="…"
                      className="min-h-11 rounded-full border border-input-border px-3 text-[13px] font-semibold text-ink"
                    >
                      Cancel
                    </SubmitButton>
                  </form>
                ) : undefined
              }
            />
          ))
        )}
      </section>
      <BottomNav active="send" />
    </Screen>
  );
}
