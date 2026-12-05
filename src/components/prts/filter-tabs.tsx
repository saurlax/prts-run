"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";

const Navigate = createContext<(href: string) => void>(() => {});

export function FilterRegion({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Navigate.Provider value={(href) => startTransition(() => router.push(href, { scroll: false }))}>
      <div aria-busy={pending || undefined} className={cn("transition-opacity", pending && "[&_[data-ranking]]:opacity-60")}>{children}</div>
    </Navigate.Provider>
  );
}

export function FilterTabs({ label, suite = false, items }: { label: string; suite?: boolean; items: { href: string; current: boolean; content: ReactNode }[] }) {
  const navigate = useContext(Navigate);
  return (
    <nav aria-label={label} className={cn("flex max-w-full overflow-x-auto", suite && "mb-3 border-b")}>
      {items.map(({ href, current, content }) => (
        <Link key={href} href={href} scroll={false} aria-current={current ? "true" : undefined}
          onNavigate={(event) => { event.preventDefault(); if (!current) navigate(href); }}
          className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 font-mono text-xs tracking-[0.12em] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring", suite ? "h-12" : "h-8", current && "border-primary text-foreground")}>
          {content}
        </Link>
      ))}
    </nav>
  );
}
