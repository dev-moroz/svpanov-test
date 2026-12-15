import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { copy } from "@/lib/copy";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
});

const LOCAL_BASE = "http://localhost:3000";

// Accepts "example.com" as well as "https://example.com/"; falls back to the local base
function siteBase(): URL {
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
    LOCAL_BASE
  ).trim();
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withScheme.replace(/\/+$/, ""));
  } catch {
    return new URL(LOCAL_BASE);
  }
}

export const metadata: Metadata = {
  metadataBase: siteBase(),
  title: copy.meta.title,
  description: copy.meta.description,
};

export const viewport: Viewport = {
  themeColor: "#151210",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={`dark ${inter.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
