import { cn } from "cn";
import { ChevronLeft, ChevronsRight, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { EmptyState } from "@/components/prts/empty-state";
import { RelativeTime } from "@/components/prts/relative-time";
import { SectionHeading } from "@/components/prts/section-heading";
import { Badge } from "@/components/ui/badge";

import { compactNumber, difficultyTier, duration, pad2, percent, runMatchStatusMeta, toneDot, toneText } from "./format";
import type { RunDetailView, RunMatchStatus, RunMatchSummaryView } from "./types";

const runStatus: Record<string, { cn: string; en: string; className: string }> = {
  queued: { cn: "排队中", en: "QUEUED", className: "border-line-2 text-muted-foreground" },
  running: { cn: "评测中", en: "RUNNING", className: "border-primary text-primary" },
  completed: { cn: "已完成", en: "COMPLETED", className: "border-line-3 text-foreground" },
  failed: { cn: "失败", en: "FAILED", className: "border-alert text-alert-text" },
  aborted: { cn: "已中止", en: "ABORTED", className: "border-risk text-risk" },
  expired: { cn: "已超时", en: "EXPIRED", className: "border-risk text-risk" },
  cancelled: { cn: "已取消", en: "CANCELLED", className: "border-line-2 text-muted-foreground" },
};

const legend: RunMatchStatus[] = ["LIVE", "WIN", "LOSS", "TIMEOUT", "QUEUED"];

function Metric({ cn: label, en, value, sub, lead, className }: { cn: string; en: string; value: ReactNode; sub?: ReactNode; lead?: boolean; className?: string }) {
  return (
    <div className={cn("relative bg-surface-ink px-3 py-2.5", lead && "prts-halftone", className)}>
      <dt className="text-[11px] text-muted-foreground">{label} <span className="prts-micro ml-1 text-[9px]" aria-hidden>{en}</span></dt>
      <dd className={cn("prts-num mt-1 leading-none", lead ? "prts-glow text-3xl text-primary" : "text-xl")}>{value}</dd>
      {sub && <dd className="mt-1 text-[11px] text-muted-foreground">{sub}</dd>}
    </div>
  );
}

function MatchCell({ match, locked }: { match: RunMatchSummaryView; locked: boolean }) {
  const meta = runMatchStatusMeta[match.status];
  const live = match.status === "LIVE";
  const finished = match.status !== "QUEUED" && !live;
  const label = `第 ${match.index + 1} 局，${meta.cn}${live && match.currentRound ? `，第 ${match.currentRound} 回合` : ""}${match.roundsPassed != null ? `，通过 ${match.roundsPassed} 回合` : ""}`;
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="prts-num text-sm">#{pad2(match.index + 1)}</span>
        <span className={cn("inline-flex items-center gap-1.5 font-display text-[10px] font-bold tracking-[.16em]", toneText[meta.tone])}>
          {live && <i className="prts-live prts-loop" aria-hidden />}{meta.en}
        </span>
      </span>
      <span className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
        {live && <span>进行至 <b className="prts-num text-foreground">R{pad2(match.currentRound ?? 0)}</b></span>}
        {finished && <>
          <span>R <b className="prts-num text-foreground">{match.roundsPassed ?? "—"}</b></span>
          <span>♜ <b className="prts-num text-foreground">{match.finalLp ?? "—"}</b></span>
          {match.bossDamageShare != null && <span>BOSS <b className="prts-num text-foreground">{percent(match.bossDamageShare, 0)}</b></span>}
        </>}
        {match.status === "QUEUED" && <span>待命</span>}
      </span>
      {(locked && match.status !== "QUEUED") && <Lock className="absolute right-2 bottom-2 size-3 text-muted-foreground" aria-hidden />}
      {match.spectatable && <ChevronsRight className="absolute right-1.5 bottom-1.5 size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />}
    </>
  );
  const frame = cn(
    "relative flex min-h-[5.5rem] flex-col gap-1 border bg-surface-ink p-2.5 text-left",
    match.status === "QUEUED" ? "border-dashed border-line-2 opacity-70" : "border-line-2",
    live && "border-primary bg-primary/8",
    match.status === "WIN" && "shadow-[inset_3px_0_0_var(--primary)]",
    (match.status === "LOSS" || match.status === "ERROR") && "shadow-[inset_3px_0_0_var(--alert)]",
    (match.status === "TIMEOUT" || match.status === "ABORTED") && "shadow-[inset_3px_0_0_var(--risk)]",
  );
  return (
    <li>
      {match.spectatable ? (
        <Link href={`/matches/${match.id}`} aria-label={`${label}，${live ? "观战" : "查看回放"}`}
          className={cn(frame, "group prts-brackets [--bk-l:8px] hover:bg-surface-3 focus-visible:outline-offset-2")}>{body}</Link>
      ) : <div aria-label={label} role="img" className={frame}>{body}</div>}
    </li>
  );
}

export type RunDetailViewProps = {
  run: RunDetailView;
  /** Request time for relative timestamps. */
  now: number;
  /** Optional slot rendered next to the status (e.g. a refresh indicator). */
  actions?: ReactNode;
  className?: string;
};

/** /runs/[id]: run header, summary metrics, progress, and the per-match status matrix. */
export function RunDetailView({ run, now, actions, className }: RunDetailViewProps) {
  const locked = run.verificationTier === "sandbox_verified";
  const status = runStatus[run.status] ?? { cn: run.status, en: run.status.toUpperCase(), className: "border-line-2 text-muted-foreground" };
  const running = run.status === "running";
  const counts = run.matches.reduce<Record<string, number>>((acc, match) => ({ ...acc, [match.status]: (acc[match.status] ?? 0) + 1 }), {});
  const progress = run.totalMatches ? run.completedMatches / run.totalMatches : 0;
  const tier = difficultyTier[run.suite.difficulty];
  const agentHref = run.agent.slug ? `/agents/${encodeURIComponent(run.agent.slug)}` : null;

  return (
    <div className={cn("space-y-8", className)}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2 border-l-3 border-l-primary pl-3">
          {agentHref && (
            <Link href={agentHref} className="inline-flex items-center gap-1 text-xs text-signal hover:underline">
              <ChevronLeft className="size-3.5" aria-hidden />返回 {run.agent.name}
            </Link>
          )}
          <p className="prts-micro" aria-hidden>EVAL RUN // {run.id.slice(0, 8).toUpperCase()}</p>
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold">
            {tier && <span className="prts-tier h-6 min-w-6 text-sm" aria-label={`难度 ${run.suite.difficulty}`}>{tier}</span>}
            {run.suite.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {agentHref ? (
              <Link href={agentHref} className="inline-flex flex-wrap items-baseline gap-2 hover:underline">
                <span className="font-medium text-signal">{run.agent.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{run.agent.owner ? `@${run.agent.owner}/` : ""}{run.agent.slug}</span>
              </Link>
            ) : (
              <>
                <span className="font-medium text-foreground">{run.agent.name}</span>
                {run.agent.slug && <span className="font-mono text-xs">{run.agent.owner ? `@${run.agent.owner}/` : ""}{run.agent.slug}</span>}
              </>
            )}
            {run.agentVersionTag && <Badge variant="outline">{run.agentVersionTag}</Badge>}
            {locked ? <span className="prts-hex prts-hex--mint"><ShieldCheck className="size-3" aria-hidden />VERIFIED</span> : <Badge variant="outline">SELF-REPORTED</Badge>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={cn("inline-flex h-7 items-center gap-2 border px-2.5 font-display text-xs font-bold tracking-[.2em]", status.className)}>
            {running && <i className="prts-live prts-loop" aria-hidden />}{status.en}<span className="sr-only">{status.cn}</span>
          </span>
          <span className="text-xs text-muted-foreground">
            开始于 <RelativeTime date={run.startedAt} now={now} />
            {run.completedAt && <> · 完成于 <RelativeTime date={run.completedAt} now={now} /></>}
          </span>
          {actions}
        </div>
      </header>

      {locked && (
        <div className="prts-hazard-edge flex items-start gap-3 border border-hazard/50 bg-hazard/8 py-3 pr-4 pl-5 text-sm" role="note">
          <span className="prts-hazard-strip" aria-hidden />
          <Lock className="mt-0.5 size-4 shrink-0 text-hazard-text" aria-hidden />
          <div>
            <p className="font-semibold">沙箱验证评测 · 轨迹已封存</p>
            <p className="mt-0.5 text-muted-foreground">本次评测只公开汇总指标与每局结果，不提供单局回放或实时观战。</p>
          </div>
        </div>
      )}

      <section aria-label="汇总指标">
        <dl className="grid grid-cols-2 gap-px border border-line-2 bg-line-2 sm:grid-cols-4 lg:grid-cols-8">
          <Metric lead className="col-span-2" cn="综合分" en="ARENA SCORE" value={run.compositeScore?.toFixed(2) ?? "—"} sub={running ? "评测完成后定榜" : undefined} />
          <Metric cn="胜率" en="WIN %" value={percent(run.winRate)} sub={`${run.winCount}/${run.completedMatches} 胜`} />
          <Metric cn="平均回合" en="AVG RND" value={run.avgRoundsPassed?.toFixed(1) ?? "—"} />
          <Metric cn="首领伤害" en="BOSS DMG" value={percent(run.avgBossDamageShare)} />
          <Metric cn="平均剩余" en="AVG LP ♜" value={run.avgFinalLp?.toFixed(1) ?? "—"} sub={run.avgLeaks != null ? `漏怪 ${run.avgLeaks.toFixed(1)}/局` : undefined} />
          <Metric cn="平均决策" en="DECISION" value={duration(run.avgDecisionMs)} />
          <Metric cn="Token" en="IN / OUT" value={<>{compactNumber(run.totalInputTokens)}<span className="text-sm text-muted-foreground"> / {compactNumber(run.totalOutputTokens)}</span></>} />
        </dl>
      </section>

      <section aria-label="评测进度" className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold">评测进度 <span className="prts-micro ml-1" aria-hidden>PROGRESS</span></span>
          <span className="prts-num">{run.completedMatches}<span className="text-muted-foreground">/{run.totalMatches}</span></span>
        </div>
        <div role="progressbar" aria-label="已完成对局" aria-valuemin={0} aria-valuemax={run.totalMatches} aria-valuenow={run.completedMatches}
          className={cn("prts-segbar h-2", run.status === "failed" && "[--_fill:var(--alert)]")} style={{ "--v": progress, "--segs": Math.max(1, run.totalMatches) } as CSSProperties} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="对局状态统计">
          {legend.map((key) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <i aria-hidden className={cn("size-2 rotate-45", toneDot[runMatchStatusMeta[key].tone])} />
              {runMatchStatusMeta[key].cn} <b className="prts-num text-foreground">{counts[key] ?? 0}</b>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionHeading kicker="MATCH MATRIX" title="对局矩阵" description={locked ? "沙箱评测仅展示每局结果。" : "点击任一对局查看回放；进行中的对局可实时观战。"} />
        {run.matches.length ? (
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5" aria-label="对局列表">
            {run.matches.map((match) => <MatchCell key={match.id} match={match} locked={locked} />)}
          </ol>
        ) : <div className="prts-panel"><EmptyState label="NO MATCHES" labelCn="对局尚未创建">评测启动后，对局将在此按序出现。</EmptyState></div>}
      </section>
    </div>
  );
}
