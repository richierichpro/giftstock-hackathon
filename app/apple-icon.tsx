import { ImageResponse } from "next/og";

import { LOGO_MARIGOLD, LogoSvg } from "@/app/_components/logo-art";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for iPhones: the GiftStock mark, full bleed (iOS rounds the corners itself). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: LOGO_MARIGOLD }}>
        <LogoSvg size={180} />
      </div>
    ),
    size,
  );
}
