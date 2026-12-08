import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AgentList } from "@/components/console/agent-list";
import { ConsoleSkeleton, consoleMetrics } from "@/components/console/console-skeleton";
import { EnvSnippet } from "@/components/console/env-snippet";
import { EvaluationHistory } from "@/components/console/evaluation-history";
import { SuitesTable } from "@/components/console/suites-table";
import { TokenTable } from "@/components/console/token-table";
import { TelemetryStrip } from "@/components/leaderboard/telemetry-strip";
import { SectionHeading } from "@/components/prts/section-heading";
import { SignOutButton } from "@/components/sign-out-button";
import { listAgents, listTokens } from "@/lib/console-agents";
import { listSuites } from "@/lib/evaluations";
import { getOperator } from "@/lib/operator";
import { getConsoleCounts, getRecentEvaluations, getRequestTime } from "@/lib/terminal-data";

export const metadata = { title: "开发者控制台" };

async function ConsoleContent({ searchParams }: Pick<PageProps<"/console">, "searchParams">) {
  const user = await getOperator();
  if (!user) redirect("/login?next=/console");
  const showEmail = !user.email.endsWith("@users.noreply.github.com");
  const [params, agents, suites, counts, now] = await Promise.all([searchParams, listAgents(user.id), listSuites(), getConsoleCounts(user.id), getRequestTime()]);
  const selected = agents.find(({ slug }) => slug === params.agent) ?? agents[0];
  const [tokens, history] = selected
    ? await Promise.all([listTokens(user.id, selected.id), getRecentEvaluations(user.id, selected.id)])
    : [[], null];
  const apiUrl = new URL(process.env.BETTER_AUTH_URL || "https://prts.run").origin;
  const metrics = [agents.length, [...counts.tokenCounts.values()].reduce((sum, total) => sum + total, 0), counts.rankedRuns, suites.length];

  return (
    <>
      <div className="prts-panel prts-panel--cut-sm mt-4 w-fit max-w-full space-y-1 border-l-3 border-l-primary px-4 py-2 sm:absolute sm:top-12 sm:right-6 sm:mt-0 sm:max-w-[42%]">
        <p className="prts-micro" aria-hidden>P1 · SEAT 01</p>
        <p className="prts-num break-all">@{user.name}</p>
        {showEmail && <p className="break-all text-xs text-muted-foreground">{user.email}</p>}
        <div className="lg:hidden"><SignOutButton /></div>
      </div>
      <TelemetryStrip items={consoleMetrics.map((label, index) => [label, metrics[index]])} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <AgentList agents={agents} selectedId={selected?.id} tokenCounts={counts.tokenCounts} username={user.name} />
        <TokenTable key={selected?.id} agent={selected} tokens={tokens} username={user.name} apiUrl={apiUrl} now={now} />
      </div>
      {selected && history && <EvaluationHistory {...history} agentSlug={selected.slug} now={now} />}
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
    <div className="prts-page-enter relative mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <div className="border-l-3 border-l-primary pl-3">
        <p className="prts-micro">OPERATOR CONSOLE</p>
        <h1 className="mt-2 text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold">开发者控制台</h1>
      </div>
      <Suspense fallback={<ConsoleSkeleton />}><ConsoleContent searchParams={searchParams} /></Suspense>
    </div>
  );
}
