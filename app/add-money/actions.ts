"use server";

import { revalidatePath } from "next/cache";

import { getProfile, requireUser } from "@/lib/auth";
import { getTrueMarkets } from "@/lib/truemarkets";
import type { MockTrueMarketsClient } from "@/lib/truemarkets-mock";
import { ensureTmUser } from "@/lib/wallet";

/** Practice mode only: adds $25 of fake USDC. The live client has no way to do this. */
export async function addPracticeMoney() {
  const user = await requireUser("/add-money");
  const tm = getTrueMarkets();
  if (tm.mode !== "mock") throw new Error("Practice money only exists in mock mode.");
  const { tmUserId } = await ensureTmUser(await getProfile(user));
  await (tm as MockTrueMarketsClient).mockDeposit(tmUserId, 25);
  revalidatePath("/");
  revalidatePath("/add-money");
}
