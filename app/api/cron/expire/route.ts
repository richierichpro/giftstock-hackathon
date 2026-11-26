import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { getStore } from "@/lib/store";

/**
 * Daily Vercel Cron (vercel.json): marks unclaimed gifts past their expiry as expired. That ends
 * their reservation, so the money is spendable again. Nothing happens on-chain: it never left the
 * sender's wallet. Vercel sends "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const expired = await getStore().expireGifts();
  console.info(`[cron] expired ${expired} gifts`);
  return NextResponse.json({ expired });
}
