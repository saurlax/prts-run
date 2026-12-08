import type { ReactNode } from "react";

import { RelativeTime } from "@/components/prts/relative-time";
import { SectionHeading } from "@/components/prts/section-heading";
import { SpectateLink } from "@/components/spectator/entry-links";
import { runMatchStatusMeta } from "@/components/spectator/format";
import { matchStatus } from "@/lib/spectator-view";
import type { getRecentEvaluations } from "@/lib/terminal-data";

type Evaluations = Awaited<ReturnType<typeof getRecentEvaluations>>;

function RecentList({ title, kicker, empty, actions, children }:
  { title: string; kicker: string; empty: string; actions?: ReactNode; children: ReactNode[] }) {
  return <section className="min-w-0">
    <SectionHeading title={title} kicker={kicker} actions={actions} />
    <div className="prts-panel">
      {children.length ? <ul className="divide-y divide-line-2">{children}</ul>
        : <p className="px-4 py-5 text-sm text-muted-foreground">{empty}</p>}
    </div>
  </section>;
}

function RecentRow({ title, detail, href, live = false, date, now }:
  { title: string; detail: string; href: string; live?: boolean; date: Date; now: number }) {
  return <li className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold" title={title}>{title}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{detail} · <RelativeTime date={date} now={now} /></p>
    </div>
    <SpectateLink href={href} live={live} className="shrink-0">
      {live ? <>LIVE<span className="sr-only"> · {title}</span></> : <>详情<span className="sr-only"> · {title}</span></>}
    </SpectateLink>
  </li>;
}

export function EvaluationHistory({ runs, practices, agentSlug, now }: Evaluations & { agentSlug: string; now: number }) {
  return <div className="mt-10 grid gap-6 lg:grid-cols-2">
    <RecentList title="最近排位评测" kicker="RANKED RUNS" empty="该 Agent 尚无排位评测。"
      actions={<SpectateLink href={`/agents/${encodeURIComponent(agentSlug)}`}>查看全部评测</SpectateLink>}>
      {runs.map(run => <RecentRow key={run.id} title={run.suite} href={`/runs/${run.id}`}
        live={run.status === "running"} detail={`${run.completedMatches}/${run.totalMatches} 局`} date={run.startedAt} now={now} />)}
    </RecentList>
    <RecentList title="最近练习赛" kicker="PRACTICE MATCHES" empty="该 Agent 尚无练习赛。">
      {practices.map(match => <RecentRow key={match.id} title={`${match.gameMode.toUpperCase()} · ${match.difficulty}`}
        href={`/matches/${match.id}`} live={match.status === "active"} detail={runMatchStatusMeta[matchStatus(match)].cn}
        date={match.startedAt} now={now} />)}
    </RecentList>
  </div>;
}
