import type { Metadata } from "next";
import QRCode from "qrcode";

import { CopyButton, SubmitButton } from "@/app/_components/client";
import { TopBar } from "@/app/_components/nav";
import { buttonClass, Notice, Rows, Row, Screen } from "@/app/_components/ui";
import { getProfile, requireUser } from "@/lib/auth";
import { fundingChain } from "@/lib/config";
import { chainLabel } from "@/lib/gift-assets";
import { formatUsd } from "@/lib/money";
import { isMockMode } from "@/lib/truemarkets";
import { ensureTmUser, senderBalance } from "@/lib/wallet";

import { addPracticeMoney } from "./actions";

export const metadata: Metadata = { title: "Add money" };

export default async function AddMoneyPage() {
  const user = await requireUser("/add-money");
  const profile = await getProfile(user);
  const chain = chainLabel(fundingChain());

  let address: string | null = null;
  let qr: string | null = null;
  let balance = null;
  try {
    address = (await ensureTmUser(profile)).address;
    qr = await QRCode.toString(address, { type: "svg", margin: 0, color: { dark: "#121212", light: "#ffffff" } });
    balance = await senderBalance(profile);
  } catch (err) {
    console.error("[add-money]", err);
  }

  return (
    <Screen>
      <TopBar title="Add money" />
      <section className="flex flex-col gap-2 px-5 pt-4">
        <h2 className="m-0 font-display text-[28px] leading-[1.1] font-bold tracking-[-0.02em]">Send USDC on {chain}</h2>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          This is your own wallet address. Send USDC on the {chain} network from an exchange or another wallet. It shows
          up here in a minute or two.
        </p>
      </section>

      {address && qr ? (
        <>
          <div className="mx-5 mt-5 flex justify-center rounded-[20px] border border-card-border bg-card p-6">
            <div
              role="img"
              aria-label={`QR code of your ${chain} deposit address`}
              className="h-[200px] w-[200px]"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          </div>
          <div className="mx-5 mt-4 flex flex-col gap-1.5">
            <label htmlFor="deposit-address" className="text-[13px] font-semibold">
              Your {chain} address
            </label>
            <div className="flex gap-2">
              <input
                id="deposit-address"
                readOnly
                value={address}
                className="h-[52px] min-w-0 flex-1 rounded-[14px] border border-input-border bg-card px-4 font-mono text-sm"
              />
              <CopyButton text={address} />
            </div>
          </div>
        </>
      ) : (
        <div className="mx-5 mt-5">
          <Notice tone="warn">We couldn&rsquo;t load your wallet just now. Refresh the page in a moment.</Notice>
        </div>
      )}

      <div className="mx-5 mt-4">
        <Notice tone="warn">
          Only send <strong>USDC</strong> on <strong>{chain}</strong>. Other coins or networks can be lost for good.
        </Notice>
      </div>

      {balance ? (
        <div className="mx-5 mt-4">
          <Rows>
            <Row label="In your wallet">{formatUsd(balance.walletCents)}</Row>
            <Row label="Set aside for gifts">{formatUsd(balance.reservedCents)}</Row>
            <Row label="Ready to gift">{formatUsd(balance.spendableCents)}</Row>
          </Rows>
        </div>
      ) : null}

      {isMockMode() ? (
        <form action={addPracticeMoney} className="mt-auto px-5 pt-6 pb-7">
          <SubmitButton pendingText="Adding…" className={buttonClass.primary}>
            Add $25 of practice money
          </SubmitButton>
        </form>
      ) : (
        <div className="pb-7" />
      )}
    </Screen>
  );
}
