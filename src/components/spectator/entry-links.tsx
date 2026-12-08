import { cn } from "cn";
import { ChevronsRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Compact entry into /runs/[id] or /matches/[id] for leaderboard rows and console tables.
 * `live` renders the mint LIVE pill (pulsing diamond); otherwise a signal text link.
 */
export function SpectateLink({ href, live = false, children, className }: { href: string; live?: boolean; children?: ReactNode; className?: string }) {
  return live ? (
    <Link href={href} className={cn("inline-flex h-6 items-center gap-1.5 border border-primary bg-primary/10 px-2 font-display text-[10px] font-bold tracking-[.18em] text-primary hover:bg-primary/20 max-sm:h-9", className)}>
      <i className="prts-live prts-loop" aria-hidden />{children ?? <>LIVE<span className="sr-only">，进入实时观战</span></>}
    </Link>
  ) : (
    <Link href={href} className={cn("group inline-flex items-center gap-0.5 text-xs text-signal hover:underline max-sm:min-h-9", className)}>
      {children ?? "详情"}<ChevronsRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
