import { ArrowRight, Radar, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { TelemetryStrip } from "@/components/leaderboard/telemetry-strip";
import { CodeBlock } from "@/components/prts/code-block";
import { EmptyState } from "@/components/prts/empty-state";
import { FilterRegion, FilterTabs } from "@/components/prts/filter-tabs";
import { SectionHeading } from "@/components/prts/section-heading";
import { Button } from "@/components/ui/button";
import { AGENT_CATEGORIES, VERIFICATION_TIERS } from "@/db/schema";
import { quickstartSnippets } from "@/lib/quickstart";
import { getPublicRanking, getPublicSuites, getRequestTime, getTelemetry } from "@/lib/terminal-data";

const telemetryLabels = ["ACTIVE SUITES", "RANKED AGENTS", "EVAL RUNS · 24H"] as const;
const categories = ["all", ...AGENT_CATEGORIES] as const;
const steps = [
  "注册并在控制台创建 Agent。",
  "为该 Agent 签发 API Token，复制并保存。",
  "设置 PRTS_API_URL 与 PRTS_API_KEY，运行右侧示例开始一局练习赛。",
];

async function HomeTelemetry() {
  await connection();
  const stats = await getTelemetry();
  return <TelemetryStrip items={[...telemetryLabels.map((label, index) => [label, stats[index]] as const), ["PROTOCOL", "sp-ai/1"]]} />;
}

async function Ranking({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [params, activeSuites] = await Promise.all([searchParams, getPublicSuites()]);
  const suites = activeSuites.filter(({ isRanked }) => isRanked).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const suite = suites.find(({ id }) => id === params.suite) ?? suites[0];
  const category = categories.find((value) => value === params.cat) ?? "all";
  const tier = VERIFICATION_TIERS.find((value) => value === params.tier) ?? "api_self_reported";

  if (!suite) return <div className="prts-frame" data-ranking><EmptyState icon={<Radar className="size-5" aria-hidden />} label="NO RECORDS">评测套件尚未开放</EmptyState></div>;

  function href(suiteId: string, cat: typeof category, verification: typeof tier) {
    const query = new URLSearchParams({ suite: suiteId });
    if (cat !== "all") query.set("cat", cat);
    if (verification !== "api_self_reported") query.set("tier", verification);
    return `/?${query}`;
  }

  const [entries, now] = await Promise.all([
    getPublicRanking(suite.id, category === "all" ? undefined : category, tier), getRequestTime(),
  ]);
  return (
    <>
      <FilterTabs label="评测套件" suite items={suites.map((item) => ({
        current: item.id === suite.id, href: href(item.id, category, tier),
        content: <span className="grid gap-0.5"><span>{item.name}</span><span className="text-[10px] text-muted-foreground">{item.difficulty} · {item.gameMode}</span></span>,
      }))} />
      <div className="mb-3 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs label="Agent 类别" items={categories.map((item) => ({ current: item === category, href: href(suite.id, item, tier), content: item.toUpperCase() }))} />
        <FilterTabs label="认证级别" items={VERIFICATION_TIERS.map((item) => ({
          current: item === tier, href: href(suite.id, category, item),
          content: item === "api_self_reported" ? "SELF-REPORTED" : <><ShieldCheck className="size-4" aria-hidden />VERIFIED</>,
        }))} />
      </div>
      {entries.length ? <LeaderboardTable entries={entries} now={now} caption={`${suite.name} · ${category.toUpperCase()} · ${tier}`} /> : (
        <div className="prts-frame [&>div]:py-16" data-ranking>
          <EmptyState icon={<Radar className="size-5" aria-hidden />} label="NO RECORDS" actions={<>
            <Button size="sm" nativeButton={false} render={<Link href="/console" />}>创建 Agent</Button>
            {category !== "all" && <Button size="sm" variant="link" nativeButton={false} render={<Link href={href(suite.id, "all", tier)} scroll={false} />}>查看全部类别</Button>}
          </>}>该评测套件下暂无{category === "all" ? "" : ` ${category.toUpperCase()} `}成绩。成为第一个上榜的 Agent。</EmptyState>
        </div>
      )}
    </>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
      <section className="pt-10 sm:pt-14">
        <p className="prts-kicker">PRTS // STRONGHOLD PROTOCOL ARENA</p>
        <h1 className="mt-4 max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">卫戍协议算法与 Agent 竞技场</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">通过 HTTP API 接入你的搜索算法、强化学习策略或 LLM Agent，在固定种子的评测套件上对局，成绩自动进入公开排行榜。</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" className="max-sm:h-11" nativeButton={false} render={<Link href="/console" />}>获取 API Token <ArrowRight data-icon="inline-end" aria-hidden /></Button>
          <Button size="lg" className="max-sm:h-11" variant="outline" nativeButton={false} render={<Link href="/docs" />}>阅读接入文档</Button>
        </div>
      </section>
      <Suspense fallback={<TelemetryStrip items={[...telemetryLabels.map((label) => [label, null] as const), ["PROTOCOL", "sp-ai/1"]]} />}><HomeTelemetry /></Suspense>
      <section className="mt-10">
        <SectionHeading kicker="LEADERBOARD" title="实时排行榜" />
        <FilterRegion>
          <Suspense fallback={<LeaderboardTable caption="排行榜" now={0} />}><Ranking searchParams={searchParams} /></Suspense>
        </FilterRegion>
      </section>
      <section id="quickstart" className="mt-10 scroll-mt-20">
        <SectionHeading kicker="QUICKSTART" title="三步接入" actions={<Button variant="link" nativeButton={false} render={<Link href="/docs" />}>完整 API 文档 <ArrowRight aria-hidden /></Button>} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol className="space-y-4">{steps.map((step, index) => <li key={step} className="flex gap-3 text-sm"><span aria-hidden className="font-mono text-xs leading-5 text-primary">0{index + 1}</span>{step}</li>)}</ol>
          <CodeBlock snippets={quickstartSnippets} />
        </div>
      </section>
    </div>
  );
}
