import { cn } from "cn";
import { FileClock, Lock, RotateCw } from "lucide-react";
import { useId, type ReactNode } from "react";

import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";

import { compactNumber, duration, percent } from "./format";
import type { MatchSummaryView } from "./types";

/** Settlement metrics of a match; used by locked / legacy / finished views. */
export function MatchSummaryGrid({ summary, className }: { summary: MatchSummaryView; className?: string }) {
  const avgDecision = summary.totalCalls ? (summary.totalDecisionMs ?? 0) / summary.totalCalls : null;
  const cells: Array<[string, string, ReactNode]> = [
    ["通过回合", "ROUNDS", summary.roundsPassed ?? "—"],
    ["剩余生命", "FINAL LP ♜", summary.finalLp ?? "—"],
    ["首领伤害占比", "BOSS DMG", percent(summary.bossDamageShare)],
    ["漏怪", "LEAKS", summary.leaksTotal ?? "—"],
    ["决策次数", "CALLS", summary.totalCalls ?? "—"],
    ["平均决策", "AVG DECISION", duration(avgDecision)],
    ["输入 Token", "TOKENS IN", compactNumber(summary.inputTokens)],
    ["输出 Token", "TOKENS OUT", compactNumber(summary.outputTokens)],
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-px border border-line-2 bg-line-2 sm:grid-cols-4", className)}>
      {cells.map(([cn_, en, value]) => (
        <div key={en} className="bg-surface-ink px-3 py-2">
          <dt className="text-[11px] text-muted-foreground">{cn_} <span className="prts-micro ml-1 text-[9px]" aria-hidden>{en}</span></dt>
          <dd className="prts-num mt-1 text-lg">{value}</dd>
        </div>
      ))}
      {summary.endReason && (
        <div className="col-span-full bg-surface-ink px-3 py-2 text-xs text-muted-foreground">结束原因 <code className="ml-1 font-mono text-foreground">{summary.endReason}</code></div>
      )}
    </dl>
  );
}

/** Sandbox-verified match: trajectory sealed, only summary metrics are public. */
export function SandboxLockedPanel({ summary, children, className }: { summary?: MatchSummaryView; children?: ReactNode; className?: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn("prts-panel prts-panel--hazard overflow-hidden", className)}>
      <span aria-hidden className="prts-hazard-tape block h-1.5" />
      <div className="grid gap-5 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <div aria-hidden className="prts-halftone grid size-24 place-items-center border border-line-2 bg-surface-ink [--_ht:color-mix(in_oklab,var(--hazard)_35%,transparent)]">
          <Lock className="size-9 text-hazard-text" />
        </div>
        <div className="space-y-2">
          <p className="prts-micro" aria-hidden>SANDBOX SEALED // TRAJECTORY CLASSIFIED</p>
          <h2 id={titleId} className="text-xl font-extrabold">轨迹已封存</h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            沙箱验证评测只公开汇总指标，不提供逐步回放或实时观战，以防评测种子与策略细节泄露。
          </p>
          {children}
        </div>
      </div>
      {summary && <MatchSummaryGrid summary={summary} className="mx-5 mb-5" />}
    </section>
  );
}

/** Match recorded before frame capture existed. */
export function LegacyNoFramesPanel({ summary, children, className }: { summary: MatchSummaryView; children?: ReactNode; className?: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn("prts-panel space-y-4 p-5", className)}>
      <div className="flex items-start gap-4">
        <div aria-hidden className="grid size-14 shrink-0 place-items-center border border-dashed border-line-3 text-muted-foreground"><FileClock className="size-6" /></div>
        <div className="space-y-1">
          <p className="prts-micro" aria-hidden>ARCHIVE // NO FRAME DATA</p>
          <h2 id={titleId} className="text-lg font-extrabold">该对局没有棋盘轨迹</h2>
          <p className="text-sm text-muted-foreground">此对局早于帧采集上线，只能查看结算指标{children ? "与决策日志" : ""}。</p>
        </div>
      </div>
      <MatchSummaryGrid summary={summary} />
      {children}
    </section>
  );
}

/** Loading skeleton matching the two-column spectator layout. */
export function SpectatorSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy="true" className={cn("grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]", className)}>
      <span className="sr-only">正在载入对局轨迹</span>
      <div className="space-y-3">
        <div className="prts-skeleton aspect-[5/2] w-full" />
        <div className="grid grid-cols-10 gap-1">{Array.from({ length: 10 }, (_, i) => <div key={i} className="prts-skeleton h-12" />)}</div>
        <div className="prts-skeleton h-24 w-full" />
      </div>
      <div className="space-y-3">
        <div className="prts-skeleton h-44 w-full" />
        <div className="prts-skeleton h-24 w-full" />
        <div className="prts-skeleton h-64 w-full" />
      </div>
    </div>
  );
}

export function SpectatorError({ message, onRetry, className }: { message?: string | null; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn("prts-panel prts-panel--alert space-y-3 p-4", className)}>
      <ErrorBanner title="轨迹通讯中断" description={message || "无法读取对局帧，请稍后重试。"} />
      {onRetry && <Button type="button" variant="outline" onClick={onRetry}><RotateCw aria-hidden />重新连接</Button>}
    </div>
  );
}
