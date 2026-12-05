"use client";

import { createContext, useContext, useRef, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";

import { LinkIndicator } from "./link-indicator";

const Navigate = createContext<(href: string) => void>(() => {});
const difficultyTiers: Record<string, string> = { NORMAL: "Ⅰ", HARD: "Ⅱ", ABYSS: "Ⅲ" };

export function FilterRegion({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Navigate.Provider value={(href) => startTransition(() => router.push(href, { scroll: false }))}>
      <div aria-busy={pending || undefined} className="prts-filter-region relative min-w-0">
        {children}
      </div>
    </Navigate.Provider>
  );
}

export function FilterTabs({ label, suite = false, items }: { label: string; suite?: boolean; items: { href: string; current: boolean; content: ReactNode; difficulty?: string }[] }) {
  const navigate = useContext(Navigate);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <nav aria-label={label} className={cn("max-w-full overflow-x-auto overflow-y-hidden border-b border-line-2", suite && "mb-3")}>
      <div ref={ref} className="relative flex w-max min-w-full">
        {items.map(({ href, current, content, difficulty }) => (
          <Link key={href} href={href} scroll={false} aria-current={current ? "true" : undefined}
            onNavigate={(event) => { event.preventDefault(); if (!current) navigate(href); }}
            className={cn("inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3 font-display text-xs font-semibold tracking-[.1em] text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-2px]", suite ? "min-h-12 py-1.5" : "h-9 max-sm:h-11", current && "bg-surface-2/65 text-foreground")}>
            {suite && difficulty && difficultyTiers[difficulty] && <span className="prts-tier" aria-hidden>{difficultyTiers[difficulty]}</span>}
            <span className="prts-brackets flex items-center gap-1.5 [--bk-l:6px] after:-inset-y-1">{content}</span>
          </Link>
        ))}
        <LinkIndicator container={ref} active={items.find(({ current }) => current)?.href} />
      </div>
    </nav>
  );
}
