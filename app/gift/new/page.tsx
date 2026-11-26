import type { Metadata } from "next";
import Link from "next/link";

import { TopBar } from "@/app/_components/nav";
import { AssetBadge, Screen } from "@/app/_components/ui";
import { getProfile, requireUser } from "@/lib/auth";
import { findGiftAsset, GIFT_ASSETS, longKindLabel } from "@/lib/gift-assets";
import { senderBalance } from "@/lib/wallet";

import { ComposeForm } from "./compose-form";

export const metadata: Metadata = { title: "New gift" };

export default async function NewGiftPage(props: PageProps<"/gift/new">) {
  const params = await props.searchParams;
  const key = typeof params.asset === "string" ? params.asset : undefined;
  const user = await requireUser(`/gift/new${key ? `?asset=${key}` : ""}`);
  const asset = findGiftAsset(key) ?? GIFT_ASSETS[0];
  const balance = await senderBalance(await getProfile(user)).catch(() => null);

  return (
    <Screen>
      <TopBar title="New gift" />
      <div className="mx-5 mt-4 flex items-center gap-3 rounded-[18px] border border-card-border bg-card px-3.5 py-3">
        <AssetBadge ticker={asset.ticker} assetClass={asset.assetClass} />
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{asset.name}</span>
          <span className="text-[13px] text-muted">{longKindLabel(asset)}</span>
        </span>
        <Link href="/#pick" className="ml-auto px-1 py-3 text-sm font-semibold underline underline-offset-[3px]">
          Change
        </Link>
      </div>
      <ComposeForm asset={asset} spendableCents={balance?.spendableCents ?? null} />
    </Screen>
  );
}
