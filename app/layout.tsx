import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";

import { DesktopQr } from "@/app/_components/client";
import { appUrl, isTestMoney } from "@/lib/config";

import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "700"],
});

const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  // Link previews (WhatsApp etc.) need absolute image URLs.
  metadataBase: new URL(appUrl()),
  title: { default: "GiftStock", template: "%s · GiftStock" },
  description: "Gift $1 to $25 of a stock or crypto with a link. Your friend gets a real wallet, no app needed.",
  applicationName: "GiftStock",
  appleWebApp: { capable: true, title: "GiftStock", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F4F4F1",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full bg-page font-sans text-ink">
        {isTestMoney() ? (
          <p role="note" className="m-0 bg-marigold px-4 py-2 text-center text-[13px] font-semibold text-ink">
            Test mode: pretend money from True Markets UAT. Nothing here is real.
          </p>
        ) : null}
        {children}
        <DesktopQr />
      </body>
    </html>
  );
}
