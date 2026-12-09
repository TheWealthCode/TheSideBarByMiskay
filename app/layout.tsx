import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";
import { hexToRgbTriplet } from "@/lib/format";
import { redisConfigured } from "@/lib/redis";
import { getSettings } from "@/lib/store";

const display = Barlow_Condensed({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-display", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "The Side Bar by Miskay — Breakfast, Brunch & Cocktails, Lekki Phase 1", template: "%s | The Side Bar by Miskay" },
  description: "Order breakfast, brunch, grilled seafood, burgers, pasta and cocktails from The Side Bar by Miskay in Lekki Phase 1, Lagos. Pickup or delivery.",
  openGraph: { type: "website", siteName: "The Side Bar by Miskay", locale: "en_NG" },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: "#06100c", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let accent = "159 211 176";
  if (redisConfigured()) {
    try {
      accent = hexToRgbTriplet((await getSettings()).appearance.accent);
    } catch {
      /* fall back to default */
    }
  }
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} style={{ ["--accent" as string]: accent }}>
      <body className="min-h-screen bg-ink font-body text-cream">{children}</body>
    </html>
  );
}
