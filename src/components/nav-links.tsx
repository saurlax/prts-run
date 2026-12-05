"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { cn } from "cn";

import { LinkIndicator } from "@/components/prts/link-indicator";

const links = [["排行榜", "LEADERBOARD", "/"], ["控制台", "CONSOLE", "/console"], ["API 文档", "API DOCS", "/docs"]] as const;

export function NavLinks({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  return (
    <nav ref={nav} aria-label="主导航" className={mobile ? "flex flex-col" : "relative hidden lg:flex lg:gap-4"}>
      {links.map(([title, label, href]) => {
        const current = href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} title={title} aria-label={mobile ? title : `${title} ${label}`} aria-current={current ? "page" : undefined} onClick={onNavigate} className={cn(
            "group flex items-center font-display text-xs font-semibold tracking-[.14em] text-muted-foreground hover:text-foreground",
            mobile ? "h-12 gap-3 border-l-3 border-l-transparent px-4" : "h-14 px-1",
            current && "text-foreground",
            current && mobile && "border-l-primary bg-surface-2",
          )}>
            {mobile && <span>{title}</span>}
            <span className={mobile ? "prts-micro" : "prts-brackets [--bk-l:6px]"} aria-hidden={mobile || undefined}>{label}</span>
          </Link>
        );
      })}
      {!mobile && <LinkIndicator container={nav} active={pathname} />}
    </nav>
  );
}
