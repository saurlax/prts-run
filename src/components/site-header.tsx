import Link from "next/link";
import { Suspense } from "react";

import { AuthStatus, AuthStatusSkeleton } from "@/components/auth-status";
import { RookMark } from "@/components/prts/rook-mark";
import { MobileMenu } from "@/components/mobile-menu";
import { NavLinks } from "@/components/nav-links";
import { ThemeSwitcher } from "@/components/theme-switcher";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 prts-header backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1 px-3 max-[359px]:px-2 sm:gap-2 sm:px-6 lg:gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-sm font-bold tracking-[.22em] max-sm:gap-1.5 max-sm:text-xs max-sm:tracking-[.12em]" aria-label="PRTS.RUN 首页">
          <RookMark size="sm" className="max-[359px]:hidden" /><span>PRTS<span className="text-primary">.RUN</span><span aria-hidden className="prts-micro hidden lg:block">STRONGHOLD PROTOCOL ARENA</span></span>
        </Link>
        <Suspense fallback={null}><NavLinks /></Suspense>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
          <span className="prts-header-action prts-micro hidden items-center gap-2 xl:inline-flex"><i className="prts-live prts-loop" aria-hidden />ONLINE</span>
          <ThemeSwitcher />
          <Suspense fallback={<AuthStatusSkeleton />}><AuthStatus /></Suspense>
          <Suspense fallback={null}><MobileMenu /></Suspense>
        </div>
      </div>
    </header>
  );
}
