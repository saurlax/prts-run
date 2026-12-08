import { cn } from "cn";
import {
  Archive, ChevronLeft, ChevronRight, ChevronsRight, Code2, Cpu, ExternalLink, Lock, ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { EmptyState } from "@/components/prts/empty-state";
import { RelativeTime } from "@/components/prts/relative-time";
import { SectionHeading } from "@/components/prts/section-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { SpectateLink } from "./entry-links";
import {
  difficultyTier, duration, getRunStatusMeta, percent, runMatchStatusMeta, safeHttpUrl, toneText,
} from "./format";
import type {
  AgentDetailView as AgentDetailData, AgentFilterOptionView, AgentPracticeItemView, AgentRunItemView,
  AgentSuiteStandingView, VerificationTier,
} from "./types";

const MAX_ARENA_SCORE = 1000;

function TierBadge({ value }: { value: VerificationTier }) {
  return value === "sandbox_verified" ? (
    <span className="prts-hex prts-hex--mint"><ShieldCheck className="size-3" aria-hidden />VERIFIED</span>
  ) : (
    <Badge variant="outline">SELF-REPORTED</Badge>
  );
}

function RunStatusPill({ status }: { status: AgentRunItemView["status"] }) {
  const meta = getRunStatusMeta(status);
  const running = status === "running";
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 border px-2 font-display text-[10px] font-bold tracking-[.16em]", meta.className)}>
      {running && <i className="prts-live prts-loop" aria-hidden />}
      {meta.en}
      <span className="sr-only">（{meta.cn}）</span>
    </span>
  );
}

function FilterRow({ label, items }: { label: string; items: AgentFilterOptionView[] }) {
  return (
    <nav aria-label={label} className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1">
      {items.map((item) => {
        const tier = item.difficulty ? difficultyTier[item.difficulty] : undefined;
        return (
          <Link
            key={item.href}
            href={item.href}
            scroll={false}
            aria-current={item.current ? "page" : undefined}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 border px-2.5 font-display text-xs font-semibold tracking-[.08em] whitespace-nowrap transition-colors focus-visible:outline-offset-[-2px] max-sm:min-h-10",
              item.current
                ? "border-primary bg-primary/10 text-foreground"
                : "border-line-2 bg-surface-ink/70 text-muted-foreground hover:border-line-3 hover:text-foreground",
            )}
          >
            {tier && <span className="prts-tier h-4 min-w-4 text-[10px]" aria-hidden>{tier}</span>}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function StandingCard({ standing, now }: { standing: AgentSuiteStandingView; now: number }) {
  const tier = difficultyTier[standing.suite.difficulty];
  const scoreRatio = Math.min(1, Math.max(0, standing.compositeScore / MAX_ARENA_SCORE));
  return (
    <Link
      href={`/runs/${standing.bestRunId}`}
      className="prts-panel prts-panel--cut-sm prts-brackets group flex min-w-0 flex-col justify-between gap-3 p-4 hover:[--_bg:var(--surface-3)] focus-visible:outline-offset-2"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {tier && <span className="prts-tier" aria-label={`难度 ${standing.suite.difficulty}`}>{tier}</span>}
          <span className="truncate font-heading text-sm font-extrabold">{standing.suite.name}</span>
        </div>
        <TierBadge value={standing.verificationTier} />
      </div>

      <div className="prts-halftone space-y-1.5 bg-surface-ink px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="prts-micro">ARENA SCORE</span>
          <span className="inline-flex items-center gap-0.5 text-xs text-signal">
            最佳评测<ChevronsRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
        <p className="prts-num text-2xl leading-none text-primary">{standing.compositeScore.toFixed(2)}</p>
        <div aria-hidden className="prts-segbar mt-1 [--segs:12]" style={{ "--v": scoreRatio } as CSSProperties} />
      </div>

      <dl className="grid grid-cols-2 gap-2 border-t border-line-2 pt-2.5 text-xs sm:grid-cols-4">
        <div>
          <dt className="prts-micro text-[9px]">WIN %</dt>
          <dd className="prts-num mt-0.5">{percent(standing.winRate)}</dd>
        </div>
        <div>
          <dt className="prts-micro text-[9px]">BOSS</dt>
          <dd className="prts-num mt-0.5">{percent(standing.avgBossDamageShare)}</dd>
        </div>
        <div>
          <dt className="prts-micro text-[9px]">AVG RND</dt>
          <dd className="prts-num mt-0.5">{standing.avgRoundsPassed.toFixed(1)}</dd>
        </div>
        <div>
          <dt className="prts-micro text-[9px]">DECISION</dt>
          <dd className="prts-num mt-0.5">{duration(standing.avgDecisionMs)}</dd>
        </div>
      </dl>

      <p className="text-[11px] text-muted-foreground">
        更新于 <RelativeTime date={standing.updatedAt} now={now} />
      </p>
    </Link>
  );
}

function RunActionCell({ run }: { run: AgentRunItemView }) {
  const locked = run.verificationTier === "sandbox_verified" || run.canSpectate === false;
  if (run.status === "running") {
    return (
      <SpectateLink href={`/runs/${run.id}`} live>
        {locked ? "进行中" : "LIVE"}
        <span className="sr-only"> · {run.suite.name}</span>
      </SpectateLink>
    );
  }
  return (
    <SpectateLink href={`/runs/${run.id}`}>
      {locked ? (
        <>
          <Lock className="mr-0.5 size-3 text-muted-foreground" aria-hidden />
          聚合战绩
        </>
      ) : "详情"}
      <span className="sr-only"> · {run.suite.name}</span>
    </SpectateLink>
  );
}

function RunCard({ run, now }: { run: AgentRunItemView; now: number }) {
  const tier = difficultyTier[run.suite.difficulty];
  const progress = run.totalMatches ? run.completedMatches / run.totalMatches : 0;
  const locked = run.verificationTier === "sandbox_verified" || run.canSpectate === false;
  const running = run.status === "running";
  const accentBar = running
    ? "shadow-[inset_3px_0_0_var(--primary)]"
    : run.status === "failed"
      ? "shadow-[inset_3px_0_0_var(--alert)]"
      : run.status === "aborted" || run.status === "expired"
        ? "shadow-[inset_3px_0_0_var(--risk)]"
        : "";

  return (
    <li>
      <Link
        href={`/runs/${run.id}`}
        className={cn(
          "prts-brackets group flex min-w-0 flex-col gap-2.5 border border-line-2 bg-surface-ink p-3.5 transition-colors hover:bg-surface-3 focus-visible:outline-offset-2",
          running && "border-primary/70",
          accentBar,
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <RunStatusPill status={run.status} />
          <TierBadge value={run.verificationTier} />
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {tier && <span className="prts-tier" aria-hidden>{tier}</span>}
          <span className="min-w-0 truncate font-heading text-sm font-extrabold">{run.suite.name}</span>
          {run.agentVersionTag && <Badge variant="outline">{run.agentVersionTag}</Badge>}
        </div>

        <div className="space-y-1">
          <div className="flex items-baseline justify-between text-xs text-muted-foreground">
            <span>进度</span>
            <span className="prts-num text-foreground">{run.completedMatches}/{run.totalMatches} 局</span>
          </div>
          <div
            aria-hidden
            className={cn("prts-segbar", run.status === "failed" && "[--_fill:var(--alert)]")}
            style={{ "--v": progress, "--segs": Math.min(20, Math.max(1, run.totalMatches)) } as CSSProperties}
          />
        </div>

        <dl className="grid grid-cols-4 gap-1.5 border-t border-line-2 pt-2 text-xs">
          <div>
            <dt className="prts-micro text-[9px]">SCORE</dt>
            <dd className="prts-num mt-0.5 font-semibold text-foreground">{run.compositeScore?.toFixed(2) ?? "—"}</dd>
          </div>
          <div>
            <dt className="prts-micro text-[9px]">WIN %</dt>
            <dd className="prts-num mt-0.5">{percent(run.winRate)}</dd>
          </div>
          <div>
            <dt className="prts-micro text-[9px]">BOSS</dt>
            <dd className="prts-num mt-0.5">{percent(run.avgBossDamageShare)}</dd>
          </div>
          <div>
            <dt className="prts-micro text-[9px]">AVG RND</dt>
            <dd className="prts-num mt-0.5">{run.avgRoundsPassed?.toFixed(1) ?? "—"}</dd>
          </div>
        </dl>

        <div className="flex items-center justify-between gap-2 border-t border-line-2 pt-2 text-[11px] text-muted-foreground">
          <span>
            <RelativeTime date={run.startedAt} now={now} />
            {run.avgDecisionMs != null && <> · {duration(run.avgDecisionMs)}</>}
          </span>
          <span className={cn("inline-flex items-center gap-1 font-medium", running ? "text-primary" : "text-signal")}>
            {locked && <Lock className="size-3" aria-hidden />}
            {running ? (locked ? "查看汇总进度" : "查看评测进度") : locked ? "聚合战绩" : "查看详情"}
            <ChevronsRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </Link>
    </li>
  );
}

function PracticeRow({ match, now }: { match: AgentPracticeItemView; now: number }) {
  const status = runMatchStatusMeta[match.status];
  const live = match.status === "LIVE";
  const tier = difficultyTier[match.difficulty];
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        {tier && <span className="prts-tier" aria-label={`难度 ${match.difficulty}`}>{tier}</span>}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-xs font-bold tracking-[.1em]">{match.gameMode.toUpperCase()} · {match.difficulty}</span>
            <span className={cn("inline-flex items-center gap-1 font-display text-[10px] font-bold tracking-[.14em]", toneText[status.tone])}>
              {live && <i className="prts-live prts-loop" aria-hidden />}
              {status.en}
              <span className="sr-only">（{status.cn}）</span>
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {match.roundsPassed != null ? `通过 ${match.roundsPassed} 回合 · ` : ""}
            <RelativeTime date={match.startedAt} now={now} />
          </p>
        </div>
      </div>
      <SpectateLink href={`/matches/${match.id}`} live={live} className="shrink-0">
        {live ? <>LIVE<span className="sr-only"> · 练习赛</span></> : <>详情<span className="sr-only"> · 练习赛</span></>}
      </SpectateLink>
    </li>
  );
}

export type AgentDetailViewProps = {
  data: AgentDetailData;
  /** Server request timestamp for stable relative dates. */
  now: number;
  /** Optional header action slot (e.g. live refresh indicator or console shortcut). */
  actions?: ReactNode;
  className?: string;
};

/** /agents/[slug]: Agent dossier, live run shortcut, suite standings, ranked runs table, owner practice log. */
export function AgentDetailView({ data, now, actions, className }: AgentDetailViewProps) {
  const { agent, isOwner, standings, liveRuns, runs, practices, suiteFilter, statusFilter, pagination } = data;
  const safeRepo = safeHttpUrl(agent.repoUrl);
  const hasDossierBody = Boolean(agent.description || agent.language || agent.modelName || safeRepo);
  const showPractices = isOwner && practices && practices.length > 0;
  const showFilterBar = (suiteFilter?.length ?? 0) > 1 || (statusFilter?.length ?? 0) > 1;
  const hasActiveFilter = suiteFilter?.slice(1).some(item => item.current) || statusFilter?.slice(1).some(item => item.current);
  const showPagination = Boolean(pagination && (pagination.prevHref || pagination.nextHref || pagination.totalRuns > runs.length));

  return (
    <div className={cn("space-y-8", className)}>
      <header className="space-y-4">
        <nav aria-label="面包屑">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <li>
              <Link href="/" className="text-signal hover:underline">排行榜</Link>
            </li>
            <li aria-hidden><ChevronRight className="size-3 text-line-3" /></li>
            <li aria-current="page" className="truncate font-medium text-foreground">{agent.name}</li>
          </ol>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-2 border-l-3 border-l-primary pl-3">
            <p className="prts-micro" aria-hidden>
              AGENT DOSSIER{agent.category ? ` // ${agent.category.toUpperCase()}` : ""}
            </p>
            <h1 className="break-words text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold">{agent.name}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono text-xs">{agent.owner ? `@${agent.owner}/` : ""}{agent.slug}</span>
              {agent.category && <Badge variant="outline">{agent.category.toUpperCase()}</Badge>}
              {isOwner && !agent.isPublic && (
                <span className="inline-flex items-center gap-1 border border-hazard/60 bg-hazard/10 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-[.14em] text-hazard-text">
                  <Lock className="size-3" aria-hidden />PRIVATE<span className="sr-only">（私有，仅作者可见）</span>
                </span>
              )}
              {agent.archivedAt && (
                <span className="inline-flex items-center gap-1 border border-line-2 bg-surface-2 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-[.14em] text-muted-foreground">
                  <Archive className="size-3" aria-hidden />ARCHIVED<span className="sr-only">（已归档）</span>
                </span>
              )}
            </div>
          </div>

          {(agent.createdAt || actions) && (
            <div className="flex flex-col items-end gap-2">
              {agent.createdAt && (
                <span className="text-xs text-muted-foreground">
                  创建于 <RelativeTime date={agent.createdAt} now={now} />
                </span>
              )}
              {actions}
            </div>
          )}
        </div>

        {hasDossierBody && (
          <div className="prts-panel prts-panel--cut-sm prts-panel--flat space-y-3 px-4 py-3.5">
            {agent.description && (
              <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-foreground/90">{agent.description}</p>
            )}
            {(agent.language || agent.modelName || safeRepo) && (
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                {agent.language && (
                  <li className="inline-flex items-center gap-1.5">
                    <Code2 className="size-3.5 text-primary" aria-hidden />
                    <span>语言 <b className="font-mono font-medium text-foreground">{agent.language}</b></span>
                  </li>
                )}
                {agent.modelName && (
                  <li className="inline-flex items-center gap-1.5">
                    <Cpu className="size-3.5 text-signal" aria-hidden />
                    <span>模型 <b className="font-mono font-medium text-foreground">{agent.modelName}</b></span>
                  </li>
                )}
                {safeRepo && (
                  <li>
                    <a
                      href={safeRepo.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-signal hover:underline"
                    >
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                      <span className="max-w-[32ch] truncate font-mono">{safeRepo.label}</span>
                      <span className="sr-only">（新窗口打开仓库）</span>
                    </a>
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        {liveRuns.length > 0 && (
          <section
            aria-label="正在进行的排位评测"
            className="prts-panel prts-panel--cut-sm px-4 py-3 [--_bg:color-mix(in_oklab,var(--primary)_9%,var(--card))] [--_line:color-mix(in_oklab,var(--primary)_60%,var(--line-2))]"
          >
            <div className="flex flex-col gap-2.5">
              {liveRuns.map((run) => {
                const tier = difficultyTier[run.suite.difficulty];
                const locked = run.verificationTier === "sandbox_verified" || run.canSpectate === false;
                const progress = run.totalMatches ? run.completedMatches / run.totalMatches : 0;
                return (
                  <div key={run.id} className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold tracking-[.18em] text-primary">
                        <i className="prts-live prts-loop" aria-hidden />LIVE
                      </span>
                      {tier && <span className="prts-tier" aria-hidden>{tier}</span>}
                      <span className="truncate text-sm font-bold">{run.suite.name}</span>
                      {run.agentVersionTag && <Badge variant="outline">{run.agentVersionTag}</Badge>}
                      <span className="prts-num text-xs text-muted-foreground">{run.completedMatches}/{run.totalMatches} 局</span>
                      <div
                        aria-hidden
                        className="prts-segbar hidden w-20 sm:block"
                        style={{ "--v": progress, "--segs": Math.min(20, Math.max(1, run.totalMatches)) } as CSSProperties}
                      />
                    </div>
                    <SpectateLink href={`/runs/${run.id}`} live className="shrink-0">
                      {locked ? "查看汇总进度" : "查看评测进度"}
                    </SpectateLink>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </header>

      {standings.length > 0 && (
        <section aria-label="套件最佳成绩">
          <SectionHeading
            kicker="BEST STANDINGS"
            title="套件最佳成绩"
            description="各活跃评测套件上的历史最佳排位记录，点击直达对应评测详情。"
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {standings.map((standing) => <StandingCard key={standing.id} standing={standing} now={now} />)}
          </div>
        </section>
      )}

      <section aria-label="排位评测记录" className="space-y-4">
        <SectionHeading
          kicker="RANKED RUNS"
          title="排位评测记录"
          description={pagination ? `共 ${pagination.totalRuns} 次排位评测；点击可进入单次评测详情与棋盘回放。` : "点击任一评测查看对局矩阵与棋盘回放。"}
        />

        {showFilterBar && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {suiteFilter && suiteFilter.length > 0 && <FilterRow label="按评测套件筛选" items={suiteFilter} />}
            {statusFilter && statusFilter.length > 0 && <FilterRow label="按评测状态筛选" items={statusFilter} />}
          </div>
        )}

        {runs.length > 0 ? (
          <>
            <div className="prts-panel hidden min-w-0 lg:block">
              <span className="prts-sweep" aria-hidden />
              <Table
                className="border-separate border-spacing-0 [&_td]:border-b [&_th]:border-b [&_th]:border-b-line-2"
                containerProps={{ tabIndex: 0, role: "region", "aria-label": `${agent.name} 排位评测记录` }}
              >
                <TableCaption className="sr-only">{agent.name} 的全部排位评测记录</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col" className="px-3">STATUS</TableHead>
                    <TableHead scope="col" className="px-3">SUITE</TableHead>
                    <TableHead scope="col" className="px-3">TIER</TableHead>
                    <TableHead scope="col" className="px-3">PROGRESS</TableHead>
                    <TableHead scope="col" className="px-3 text-right" aria-label="Arena Score">SCORE</TableHead>
                    <TableHead scope="col" className="px-3 text-right">WIN %</TableHead>
                    <TableHead scope="col" className="px-3 text-right">BOSS %</TableHead>
                    <TableHead scope="col" className="px-3 text-right">AVG RND</TableHead>
                    <TableHead scope="col" className="px-3 text-right">DECISION</TableHead>
                    <TableHead scope="col" className="px-3 text-right">STARTED</TableHead>
                    <TableHead scope="col" className="px-3 text-right">ACTION</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr:last-child_td]:border-b-0">
                  {runs.map((run) => {
                    const tier = difficultyTier[run.suite.difficulty];
                    const progress = run.totalMatches ? run.completedMatches / run.totalMatches : 0;
                    return (
                      <TableRow key={run.id} className="h-12">
                        <TableCell className="px-3 py-1.5">
                          <RunStatusPill status={run.status} />
                        </TableCell>
                        <TableCell className="max-w-56 px-3 py-1.5">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {tier && <span className="prts-tier h-4 min-w-4 text-[10px]" aria-hidden>{tier}</span>}
                            <Link href={`/runs/${run.id}`} className="truncate font-medium hover:text-primary hover:underline">
                              {run.suite.name}
                            </Link>
                          </div>
                          {run.agentVersionTag && (
                            <span className="mt-0.5 inline-block font-mono text-[11px] text-muted-foreground">{run.agentVersionTag}</span>
                          )}
                        </TableCell>
                        <TableCell className="px-3 py-1.5">
                          <TierBadge value={run.verificationTier} />
                        </TableCell>
                        <TableCell className="px-3 py-1.5">
                          <div className="w-20 space-y-1">
                            <span className="prts-num block text-xs">{run.completedMatches}/{run.totalMatches}</span>
                            <div
                              aria-hidden
                              className={cn("prts-segbar", run.status === "failed" && "[--_fill:var(--alert)]")}
                              style={{ "--v": progress, "--segs": Math.min(10, Math.max(1, run.totalMatches)) } as CSSProperties}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="px-3 py-1.5 text-right font-mono font-semibold tabular-nums">
                          {run.compositeScore?.toFixed(2) ?? <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="px-3 py-1.5 text-right font-mono tabular-nums">{percent(run.winRate)}</TableCell>
                        <TableCell className="px-3 py-1.5 text-right font-mono tabular-nums">{percent(run.avgBossDamageShare)}</TableCell>
                        <TableCell className="px-3 py-1.5 text-right font-mono tabular-nums">{run.avgRoundsPassed?.toFixed(1) ?? "—"}</TableCell>
                        <TableCell className="px-3 py-1.5 text-right font-mono tabular-nums">{duration(run.avgDecisionMs)}</TableCell>
                        <TableCell className="px-3 py-1.5 text-right text-xs text-muted-foreground whitespace-nowrap">
                          <RelativeTime date={run.startedAt} now={now} />
                        </TableCell>
                        <TableCell className="px-3 py-1.5 text-right">
                          <RunActionCell run={run} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden" aria-label={`${agent.name} 排位评测列表`}>
              {runs.map((run) => <RunCard key={run.id} run={run} now={now} />)}
            </ul>

            {showPagination && pagination && (
              <nav aria-label="排位评测分页" className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 pt-3 text-xs text-muted-foreground">
                <span>
                  第 <b className="prts-num text-foreground">{pagination.page}</b> 页 · 共 <b className="prts-num text-foreground">{pagination.totalRuns}</b> 次排位评测
                </span>
                <div className="flex items-center gap-2">
                  {pagination.prevHref ? (
                    <Link href={pagination.prevHref} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      <ChevronLeft aria-hidden />上一页
                    </Link>
                  ) : (
                    <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-45")}>
                      <ChevronLeft aria-hidden />上一页
                    </span>
                  )}
                  {pagination.nextHref && pagination.hasMore ? (
                    <Link href={pagination.nextHref} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      下一页<ChevronRight aria-hidden />
                    </Link>
                  ) : (
                    <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-45")}>
                      下一页<ChevronRight aria-hidden />
                    </span>
                  )}
                </div>
              </nav>
            )}
          </>
        ) : (
          <div className="prts-panel">
            <EmptyState label="NO RANKED RUNS" labelCn="暂无排位评测">
              {pagination?.prevHref ? "此页没有排位评测记录。" : hasActiveFilter
                ? "当前筛选条件下没有排位评测记录，请切换套件或状态条件。"
                : "该 Agent 尚无排位评测记录。"}
            </EmptyState>
            {(pagination?.prevHref || hasActiveFilter) && (
              <div className="flex flex-wrap justify-end gap-2 px-4 pb-4">
                {hasActiveFilter && (
                  <Link href={`/agents/${encodeURIComponent(agent.slug)}`} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    重置筛选
                  </Link>
                )}
                {pagination?.prevHref && (
                  <Link href={pagination.prevHref} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    <ChevronLeft aria-hidden />{pagination.totalRuns > 0 ? "返回最后一页" : "返回第一页"}
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {showPractices && (
        <section aria-label="最近练习赛">
          <SectionHeading
            kicker="PRACTICE MATCHES · OWNER ONLY"
            title="最近练习赛"
            description="仅 Agent 作者可见的练习对局记录，点击可直接查看回放或实时观战。"
          />
          <div className="prts-panel prts-panel--cut-sm">
            <ul className="divide-y divide-line-2">
              {practices.map((match) => <PracticeRow key={match.id} match={match} now={now} />)}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
