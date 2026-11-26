import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for iPhones: the GiftStock mark. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#FFC53D" }}>
        <div style={{ position: "absolute", left: 76, top: 0, width: 28, height: 180, background: "#121212" }} />
        <div style={{ position: "absolute", left: 0, top: 76, width: 180, height: 28, background: "#121212" }} />
      </div>
    ),
    size,
  );
}
