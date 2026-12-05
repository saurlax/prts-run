import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AgentList } from "@/components/console/agent-list";
import { ConsoleSkeleton, consoleMetrics } from "@/components/console/console-skeleton";
import { EnvSnippet } from "@/components/console/env-snippet";
import { SuitesTable } from "@/components/console/suites-table";
import { TokenTable } from "@/components/console/token-table";
import { TelemetryStrip } from "@/components/leaderboard/telemetry-strip";
import { SectionHeading } from "@/components/prts/section-heading";
import { listAgents, listTokens } from "@/lib/console-agents";
import { listSuites } from "@/lib/evaluations";
import { getOperator } from "@/lib/operator";
import { getConsoleCounts, getRequestTime } from "@/lib/terminal-data";

export const metadata = { title: "开发者控制台" };

async function ConsoleContent({ searchParams }: Pick<PageProps<"/console">, "searchParams">) {
  const user = await getOperator();
  if (!user) redirect("/login?next=/console");
  const [params, agents, suites, counts, now] = await Promise.all([searchParams, listAgents(user.id), listSuites(), getConsoleCounts(user.id), getRequestTime()]);
  const selected = agents.find(({ slug }) => slug === params.agent) ?? agents[0];
  const tokens = selected ? await listTokens(user.id, selected.id) : [];
  const apiUrl = new URL(process.env.NEXT_PUBLIC_APP_URL || "https://prts.run").origin;
  const metrics = [agents.length, [...counts.tokenCounts.values()].reduce((sum, total) => sum + total, 0), counts.rankedRuns, suites.length];

  return (
    <>
      <p className="mt-2 break-all font-mono text-xs text-muted-foreground sm:mt-0 sm:text-right">@{user.name} · {user.email}</p>
      <TelemetryStrip items={consoleMetrics.map((label, index) => [label, metrics[index]])} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <AgentList agents={agents} selectedId={selected?.id} tokenCounts={counts.tokenCounts} username={user.name} />
        <TokenTable key={selected?.id} agent={selected} tokens={tokens} username={user.name} apiUrl={apiUrl} now={now} />
      </div>
      <section className="mt-10">
        <SectionHeading kicker="EVAL SUITES" title="活跃评测套件" description="排名评测在全部种子上运行，成绩取最佳一次。" />
        <SuitesTable suites={suites} />
      </section>
      <section className="mt-10">
        <SectionHeading kicker="ENVIRONMENT" title="接入配置" />
        <EnvSnippet apiUrl={apiUrl} />
      </section>
    </>
  );
}

export default function ConsolePage({ searchParams }: PageProps<"/console">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <p className="prts-kicker">OPERATOR CONSOLE</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">开发者控制台</h1>
      <Suspense fallback={<ConsoleSkeleton />}><ConsoleContent searchParams={searchParams} /></Suspense>
    </div>
  );
}
