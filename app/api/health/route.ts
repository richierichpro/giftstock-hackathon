import { connection, NextResponse } from "next/server";

import { getTrueMarkets } from "@/lib/truemarkets";

/**
 * Public health check: which True Markets mode we're in and what True Markets says our
 * server's country may trade (it decides by the request's IP, so this shows the Vercel region works).
 */
export async function GET() {
  await connection();
  const tm = getTrueMarkets();
  try {
    const availability = await tm.getAvailability();
    return NextResponse.json({ mode: tm.mode, server_region: process.env.VERCEL_REGION ?? "local", availability });
  } catch (err) {
    return NextResponse.json({ mode: tm.mode, error: (err as Error).message }, { status: 502 });
  }
}
