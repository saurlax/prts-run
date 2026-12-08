import type { Metadata } from "next";
import { Geist, Geist_Mono, Oxanium } from "next/font/google";
import { Suspense } from "react";

import { PrtsBackdrop } from "@/components/fx/prts-backdrop";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const oxanium = Oxanium({ variable: "--font-oxanium", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://prts.run"),
  title: { default: "PRTS.RUN — 卫戍协议算法与 Agent 竞技场", template: "%s · PRTS.RUN" },
  description: "卫戍协议（Stronghold Protocol）传统算法、强化学习与 LLM Agent 的在线评测与排行榜平台。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${oxanium.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:px-3 focus:py-2 prts-btn prts-btn--primary">
          跳到主要内容
        </a>
        <ThemeProvider>
          <Suspense fallback={null}><PrtsBackdrop /></Suspense>
          <SiteHeader />
          <main id="main" className="relative flex-1">{children}</main>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
