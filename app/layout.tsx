import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";

import { DesktopQr } from "@/app/_components/client";
import { MockBadge } from "@/app/_components/ui";
import { isPracticeAuth } from "@/lib/auth";
import { isMockMode } from "@/lib/truemarkets";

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
  const practice = isMockMode() || isPracticeAuth();
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full bg-page font-sans text-ink">
        {practice ? (
          <div className="flex items-center justify-center gap-2 bg-ink px-4 py-1.5 text-xs font-medium text-white">
            <MockBadge />
            Practice mode: fake money, no real trades
          </div>
        ) : null}
        {children}
        <DesktopQr />
      </body>
    </html>
  );
}
