import { ImageResponse } from "next/og";

import { assetOf } from "@/lib/gift-view";
import { formatUsdShort } from "@/lib/money";
import { getStore } from "@/lib/store";
import { isGiftCode } from "@/lib/wallet";

/** The card WhatsApp, iMessage and others show when a gift link is shared. */
export const alt = "A gift on GiftStock";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#121212";
const MARIGOLD = "#FFC53D";
const MARIGOLD_DARK = "#F2B020";

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export default async function GiftPreviewImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  let headline = "A piece of the market, waiting for you";
  let detail: string | null = null;
  try {
    const gift = isGiftCode(code) ? await getStore().getGiftByCode(code) : null;
    if (gift && gift.status === "pending") {
      headline = `${clip(gift.sender_name, 24)} sent you a gift`;
      detail = `${formatUsdShort(gift.amount_cents)} of ${assetOf(gift).name}`;
    }
  } catch {
    // No database or a bad link: the generic card is still a fine preview.
  }

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: "#F4F4F1", padding: 72 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 48 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", position: "relative", width: 48, height: 48, borderRadius: 13, background: MARIGOLD, overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 20, top: 0, width: 8, height: 48, background: INK }} />
              <div style={{ position: "absolute", left: 0, top: 20, width: 48, height: 8, background: INK }} />
            </div>
            <div style={{ fontSize: 40, fontWeight: 700 }}>GiftStock</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{headline}</div>
            {detail ? <div style={{ fontSize: 48, fontWeight: 700, color: MARIGOLD }}>{detail}</div> : null}
          </div>
          <div style={{ fontSize: 30, color: "#A9A8A2" }}>Open it in a minute. No app or crypto wallet needed.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 360 }}>
          <div style={{ display: "flex", position: "relative", width: 330, height: 330 }}>
            <div style={{ position: "absolute", left: 20, top: 110, width: 290, height: 220, borderRadius: 22, background: MARIGOLD }} />
            <div style={{ position: "absolute", left: 0, top: 70, width: 330, height: 64, borderRadius: 18, background: MARIGOLD_DARK }} />
            <div style={{ position: "absolute", left: 143, top: 70, width: 44, height: 260, background: "#FFFFFF" }} />
            <div style={{ position: "absolute", left: 92, top: 14, width: 70, height: 56, borderRadius: 36, border: "12px solid #FFFFFF" }} />
            <div style={{ position: "absolute", left: 168, top: 14, width: 70, height: 56, borderRadius: 36, border: "12px solid #FFFFFF" }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
