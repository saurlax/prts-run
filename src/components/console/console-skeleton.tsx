import { TelemetryStrip } from "@/components/leaderboard/telemetry-strip";
import { Skeleton } from "@/components/ui/skeleton";

export const consoleMetrics = ["AGENTS", "ACTIVE TOKENS", "RANKED RUNS", "ACTIVE SUITES"] as const;

export function ConsoleSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only">加载中</span>
      <span className="prts-busy-bar prts-loop mt-4" aria-hidden />
      <p className="prts-micro mt-2" aria-hidden>ESTABLISHING LINK…</p>
      <TelemetryStrip items={consoleMetrics.map((label) => [label, null])} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="prts-frame self-start">
          <div className="flex h-12 items-center border-b px-4"><Skeleton className="h-3 w-24" /></div>
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="flex h-14 items-center border-b px-4 last:border-b-0"><Skeleton className="h-3 w-36" /></div>)}
        </div>
        <div className="prts-frame self-start">
          <div className="flex h-18 items-center justify-between border-b px-4"><Skeleton className="h-6 w-36" /><Skeleton className="h-8 w-24" /></div>
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="flex h-10 items-center border-b px-4 last:border-b-0"><Skeleton className="h-3 w-32" /></div>)}
        </div>
      </div>
    </div>
  );
}
