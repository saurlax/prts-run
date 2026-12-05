import { Activity, Castle, Grid3x3, KeyRound } from "lucide-react";
import type { CSSProperties } from "react";

import { CountUp } from "@/components/fx/count-up";
import { Skeleton } from "@/components/ui/skeleton";

const icons = { "ACTIVE SUITES": Grid3x3, "RANKED AGENTS": Castle, AGENTS: Castle, "ACTIVE TOKENS": KeyRound, "RANKED RUNS": Activity };
const levels = [.35, .6, .8, 1];

export function TelemetryStrip({ items }: { items: readonly (readonly [string, number | string | null])[] }) {
  return (
    <dl className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-busy={items.some(([, value]) => value === null) || undefined}>
      {items.map(([label, value], index) => {
        const Icon = icons[label as keyof typeof icons] ?? Activity;
        return (
          <div key={label} className="prts-panel prts-panel--cut-sm prts-reveal min-w-0 space-y-2 px-3 py-3 sm:px-5 sm:py-4" style={{ "--i": index } as CSSProperties}>
            <dt className="prts-micro relative flex min-h-5 items-center gap-2">
              {label === "PROTOCOL" ? <i className="prts-live prts-loop" aria-hidden /> : <Icon className="size-3.5 shrink-0 text-primary" aria-hidden />}
              {label}
            </dt>
            <dd>
              <span className="prts-halftone pointer-events-none absolute inset-y-2 right-2 w-2/5" aria-hidden />
              <span className="prts-sweep" aria-hidden />
              <div className="prts-num relative mb-2 flex h-11 items-center text-[clamp(1.75rem,3vw,2.5rem)] leading-none">
                {value === null ? <Skeleton className="h-8 w-20" /> : typeof value === "number" ? <CountUp value={value} /> : value}
              </div>
              <div className="prts-segbar" style={{ "--v": levels[index % levels.length] } as CSSProperties} aria-hidden />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
