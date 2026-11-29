import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { TopBar } from "@/app/_components/nav";
import { Notice, Screen, stagger } from "@/app/_components/ui";
import { formatQty } from "@/lib/money";
import { getTrueMarkets, type TransactionDetail } from "@/lib/truemarkets";
import { explorerLink } from "@/lib/wallet";

export const metadata: Metadata = {
  title: "Proof of real trades",
  description: "Every transfer and purchase GiftStock has made through the True Markets Gateway, with block explorer links.",
};

/**
 * Public proof page: our organization's completed transfers and orders, straight from
 * GET /v1/gateway/organizations/{org}/transactions. No names or user ids are shown.
 */
export default async function ProofPage() {
  await connection(); // always live: never prerendered at build time
  const tm = getTrueMarkets();
  let rows: TransactionDetail[] = [];
  let orgId: string | null = null;
  let failed = false;
  try {
    const [page, org] = await Promise.all([tm.listOrgTransactions({ status: "completed", limit: 100 }), tm.organizationId()]);
    rows = page.data.filter((t) => t.type === "order" || t.type === "transfer");
    orgId = org;
  } catch (err) {
    console.error("[proof]", err);
    failed = true;
  }
  const orders = rows.filter((r) => r.type === "order").length;
  const transfers = rows.filter((r) => r.type === "transfer").length;

  return (
    <Screen>
      <TopBar back="/" title="Proof" />
      <section className="gs-in flex flex-col gap-2 px-5 pt-4">
        <h2 className="m-0 flex items-center gap-2 font-display text-[30px] leading-[1.08] font-bold tracking-[-0.03em]">
          {tm.environment === "uat" ? "Every test trade" : "Every real trade"}
        </h2>
        <p className="m-0 text-[15px] leading-normal text-secondary">
          Each gift is a USDC transfer to the friend&rsquo;s wallet and, unless they chose dollars, a purchase in that wallet.
          This list comes live from True Markets. Open any row on the block explorer to check it yourself.
        </p>
      </section>

      {tm.environment === "uat" ? (
        <div className="mx-5 mt-4">
          <Notice tone="warn">
            Test mode: this app is connected to True Markets UAT, so these are pretend trades, not real money.
          </Notice>
        </div>
      ) : null}

      {failed ? (
        <div className="mx-5 mt-5">
          <Notice tone="warn">Couldn&rsquo;t reach True Markets just now. Refresh in a moment.</Notice>
        </div>
      ) : (
        <>
          <p className="gs-in m-0 px-5 pt-4 text-sm text-secondary" style={stagger(2)}>
            <strong className="text-ink">{transfers}</strong> {transfers === 1 ? "transfer" : "transfers"} and{" "}
            <strong className="text-ink">{orders}</strong> {orders === 1 ? "purchase" : "purchases"} completed (latest 100).
          </p>
          <ul style={stagger(3)} className="gs-in mx-5 mt-3 mb-4 flex list-none flex-col divide-y divide-divider rounded-[18px] border border-card-border bg-card p-0 px-4">
            {rows.length === 0 ? <li className="py-4 text-sm text-secondary">No completed trades yet.</li> : null}
            {rows.map((t) => {
              const link = explorerLink(t.explorer_url, t.tx_hash, t.order?.chain ?? t.transfer?.chain ?? "base");
              const side = t.order?.side === "sell" ? "Sold" : t.type === "order" ? "Bought" : "Sent";
              return (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">
                      {side} {t.qty ? formatQty(t.qty) : ""} {t.asset_symbol ?? ""}
                    </span>
                    <span className="text-[13px] text-muted">
                      {new Date(t.completed_at ?? t.created_at ?? 0).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
                    </span>
                  </span>
                  {link ? (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-none items-center gap-1 text-sm font-semibold">
                      Explorer
                      <ExternalLink size={16} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-[13px] text-muted">no link</span>
                  )}
                </li>
              );
            })}
          </ul>
          {orgId ? (
            <p className="m-0 px-5 pb-7 text-xs leading-relaxed break-all text-muted">
              True Markets organization: {orgId}. Source: GET /v1/gateway/organizations/&#123;org&#125;/transactions?status=completed
            </p>
          ) : null}
        </>
      )}
    </Screen>
  );
}
