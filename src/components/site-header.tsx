import Link from "next/link";
import { Suspense } from "react";

import { AuthStatus, AuthStatusSkeleton } from "@/components/auth-status";
import { MobileMenu } from "@/components/mobile-menu";
import { NavLinks } from "@/components/nav-links";
import { ThemeSwitcher } from "@/components/theme-switcher";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-mono text-sm font-semibold tracking-[0.2em]" aria-label="PRTS.RUN 首页">
          <span className="size-2 bg-primary" aria-hidden /><span>PRTS<span className="text-primary">.RUN</span></span>
        </Link>
        <NavLinks />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeSwitcher />
          <Suspense fallback={<AuthStatusSkeleton />}><AuthStatus /></Suspense>
          <MobileMenu />
        </div>
      </div>
      <div className="h-px prts-stripes [--prts-stripe-color:var(--primary)] opacity-40" aria-hidden />
    </header>
  );
}
