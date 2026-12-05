"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const links = [["LEADERBOARD", "/"], ["CONSOLE", "/console"], ["API DOCS", "/docs"]] as const;

export function NavLinks({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="主导航" className={mobile ? "flex flex-col" : "hidden md:flex md:gap-6"}>
      {links.map(([label, href]) => {
        const current = href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} onClick={onNavigate} className={cn(
            "relative inline-flex items-center font-mono text-xs tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground",
            mobile ? "h-12 border-l-2 border-l-transparent px-4" : "h-14 px-1",
            current && "text-foreground",
            current && mobile && "border-l-primary",
          )}>
            {label}
            {current && !mobile && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
          </Link>
        );
      })}
    </nav>
  );
}
