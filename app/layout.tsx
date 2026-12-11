import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import { SiteNav } from "@/components/site-nav";
import { siteUrl } from "@/lib/mail";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const DESCRIPTION =
  "全國救護技術員（EMT-1、EMT-2、EMT-P）初訓與繼續教育（複訓）場次一次查，可依縣市、級別、日期篩選，附費用、名額與報名連結，並提供證照到期提醒。";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "EMT 場次查詢｜救護技術員初訓、複訓課程", template: "%s｜EMT 場次查詢" },
  description: DESCRIPTION,
  applicationName: "EMT 場次查詢",
  openGraph: { type: "website", locale: "zh_TW", siteName: "EMT 場次查詢" }, // og:description 沿用各頁的 description
  // Google Search Console 驗證：在 .env 填 GOOGLE_SITE_VERIFICATION（HTML 標記驗證碼）
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-Hant"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pb-0">
        <header className="top-0 z-10 border-b bg-card sm:sticky">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-x-6 px-4 sm:h-15">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              {/* 生命之星：三條交錯的直條 */}
              <svg viewBox="0 0 24 24" aria-hidden className="size-6 text-primary">
                <rect width="24" height="24" rx="6" fill="currentColor" />
                <g fill="var(--primary-foreground)">
                  <rect x="10.5" y="5" width="3" height="14" rx="1" />
                  <rect x="10.5" y="5" width="3" height="14" rx="1" transform="rotate(60 12 12)" />
                  <rect x="10.5" y="5" width="3" height="14" rx="1" transform="rotate(-60 12 12)" />
                </g>
              </svg>
              EMT 場次查詢
            </Link>
            <SiteNav />
          </div>
        </header>
        <div className="flex-1 pb-10">{children}</div>
        <footer className="mt-auto border-t">
          <p className="mx-auto max-w-5xl px-4 py-6 text-xs text-muted-foreground">
            場次資料彙整自各機構官網，名額與報名狀態以官網為準。資料有誤？<Link href="/report">回報錯誤</Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
