import type { Metadata } from "next";
import QRCode from "qrcode";

import { CopyButton, SubmitButton } from "@/app/_components/client";
import { TopBar } from "@/app/_components/nav";
import { buttonClass, Notice, Rows, Row, Screen, stagger } from "@/app/_components/ui";
import { getProfile, requireUser } from "@/lib/auth";
import { fundingChain, isTestMoney } from "@/lib/config";
import { chainLabel } from "@/lib/gift-assets";
import { formatUsd } from "@/lib/money";
import { ensureTmUser, senderBalance, TEST_MONEY_USD } from "@/lib/wallet";

import { addTestMoneyAction } from "./actions";

export const metadata: Metadata = { title: "Add money" };

export default async function AddMoneyPage(props: PageProps<"/add-money">) {
  const user = await requireUser("/add-money");
  const testMoney = isTestMoney();
  const testResult = (await props.searchParams).test;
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
      {testMoney ? (
        <section className="gs-in mx-5 mt-4 flex flex-col gap-3 rounded-[20px] bg-marigold p-5">
          <h2 className="m-0 font-display text-[24px] leading-[1.1] font-bold tracking-[-0.02em]">Add test money</h2>
          <p className="m-0 text-[15px] leading-normal text-on-marigold">
            This app is connected to True Markets&rsquo; test environment, so you can try everything with pretend USDC.
            None of it is real money.
          </p>
          {testResult === "added" ? (
            <p role="status" className="m-0 rounded-[14px] bg-marigold-light px-4 py-3 text-sm font-semibold">
              Added {formatUsd(TEST_MONEY_USD * 100)} of test USDC.
            </p>
          ) : testResult === "failed" ? (
            <p role="alert" className="m-0 rounded-[14px] bg-marigold-light px-4 py-3 text-sm">
              True Markets didn&rsquo;t add the test money just now. Try again in a minute.
            </p>
          ) : null}
          <form action={addTestMoneyAction}>
            <SubmitButton pendingText="Adding test money…" className={buttonClass.primary}>
              Add {formatUsd(TEST_MONEY_USD * 100)} of test USDC
            </SubmitButton>
          </form>
        </section>
      ) : null}
      <section className="gs-in flex flex-col gap-2 px-5 pt-4">
        <h2 className="m-0 font-display text-[28px] leading-[1.1] font-bold tracking-[-0.02em]">
          {testMoney ? `Or send test USDC on ${chain}` : `Send USDC on ${chain}`}
        </h2>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          {testMoney
            ? "This is your test wallet's address. You can send it test USDC from your True Markets UAT account (Send)."
            : `This is your own wallet address. Send USDC on the ${chain} network from an exchange or another wallet. It shows up here in a minute or two.`}
        </p>
      </section>

      {address && qr ? (
        <>
          <div className="gs-in mx-5 mt-5 flex justify-center rounded-[20px] border border-card-border bg-card p-6" style={stagger(2)}>
            <div
              role="img"
              aria-label={`QR code of your ${chain} deposit address`}
              className="h-[200px] w-[200px]"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          </div>
          <div className="gs-in mx-5 mt-4 flex flex-col gap-1.5" style={stagger(3)}>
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

      <div className="gs-in mx-5 mt-4" style={stagger(4)}>
        {testMoney ? (
          <Notice tone="warn">
            <strong>Never send real money here.</strong> This is a test wallet: real USDC sent to it may be lost for good.
          </Notice>
        ) : (
          <Notice tone="warn">
            Only send <strong>USDC</strong> on <strong>{chain}</strong>. Other coins or networks can be lost for good.
          </Notice>
        )}
      </div>

      {balance ? (
        <div className="gs-in mx-5 mt-4" style={stagger(5)}>
          <Rows>
            <Row label="In your wallet">{formatUsd(balance.walletCents)}</Row>
            <Row label="Set aside for gifts">{formatUsd(balance.reservedCents)}</Row>
            <Row label="Ready to gift">{formatUsd(balance.spendableCents)}</Row>
          </Rows>
        </div>
      ) : null}

      <div className="pb-7" />
    </Screen>
  );
}
