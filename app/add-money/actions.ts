"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getProfile, requireUser } from "@/lib/auth";
import { isTestMoney } from "@/lib/config";
import { addTestMoney } from "@/lib/wallet";

/** "Add test money" on the Add money screen. Only exists in True Markets UAT (pretend money). */
export async function addTestMoneyAction() {
  const user = await requireUser("/add-money");
  if (!isTestMoney()) redirect("/add-money");
  let ok = true;
  try {
    await addTestMoney(await getProfile(user));
  } catch (err) {
    console.error("[add-money] test deposit", err);
    ok = false;
  }
  revalidatePath("/");
  redirect(ok ? "/add-money?test=added" : "/add-money?test=failed");
}
