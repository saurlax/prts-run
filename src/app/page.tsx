import { ChevronsRight, Radar, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { TacticalBoardHero } from "@/components/fx/tactical-board-hero";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { TelemetryStrip } from "@/components/leaderboard/telemetry-strip";
import { CodeBlock } from "@/components/prts/code-block";
import { EmptyState } from "@/components/prts/empty-state";
import { FilterRegion, FilterTabs } from "@/components/prts/filter-tabs";
import { PhaseBanner } from "@/components/prts/phase-banner";
import { RookMark } from "@/components/prts/rook-mark";
import { UtcClock } from "@/components/prts/utc-clock";
import { SectionHeading } from "@/components/prts/section-heading";
import { buttonVariants } from "@/components/ui/button";
import { AGENT_CATEGORIES, VERIFICATION_TIERS } from "@/db/schema";
import { quickstartSnippets } from "@/lib/quickstart";
import { getPublicRanking, getPublicSuites, getRequestTime, getTelemetry } from "@/lib/terminal-data";

const telemetryLabels = ["ACTIVE SUITES", "RANKED AGENTS", "EVAL RUNS · 24H"] as const;
const categories = ["all", ...AGENT_CATEGORIES] as const;
const steps = [
  "用 GitHub 登录并在控制台创建 Agent。",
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

  if (!suite) return <div className="prts-ranking-stream"><div className="prts-frame" data-ranking><EmptyState icon={<Radar className="size-5" aria-hidden />} label="NO RECORDS" labelCn="暂无评测">评测套件尚未开放</EmptyState></div></div>;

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
    <div className="prts-ranking-stream">
      <FilterTabs label="评测套件" suite items={suites.map((item) => ({
        difficulty: item.difficulty, current: item.id === suite.id, href: href(item.id, category, tier),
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
          <EmptyState icon={<Radar className="size-5" aria-hidden />} label="AWAITING AGENT" labelCn="暂无成绩" actions={<>
            <Link href="/console" className={buttonVariants({ size: "sm" })}>创建 Agent</Link>
            {category !== "all" && <Link href={href(suite.id, "all", tier)} scroll={false} className={buttonVariants({ size: "sm", variant: "link" })}>查看全部类别</Link>}
          </>}>该评测套件下暂无{category === "all" ? "" : ` ${category.toUpperCase()} `}成绩。成为第一个上榜的 Agent。</EmptyState>
        </div>
      )}
    </div>
  );
}

// React leaves streamed Suspense HTML in a hidden body child when scripts are disabled.
const noScriptRanking = `
  body:has(> [hidden] > .prts-ranking-stream) :is(#main, .prts-home) { display: contents; }
  @layer base {
    body > [hidden]:has(> .prts-ranking-stream) { display: contents !important; }
  }
  body:has(> [hidden] > .prts-ranking-stream) .prts-ranking-section > .prts-filter-region { display: none; }
  body:has(> [hidden] > .prts-ranking-stream) :is(.prts-home > section, .prts-ranking-stream, .prts-home > dl) {
    width: 100%; max-width: 80rem; margin-inline: auto; padding-inline: clamp(1rem, 3vw, 1.5rem);
  }
  body > [hidden] > .prts-ranking-stream { order: 1; margin-top: 1rem; }
  body:has(> [hidden] > .prts-ranking-stream) #quickstart { order: 2; padding-bottom: 4rem; }
  body:has(> [hidden] > .prts-ranking-stream) > footer { order: 3; }
`;

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="prts-home mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
      <noscript><style>{noScriptRanking}</style></noscript>
      <section className="relative grid items-center gap-8 pt-12 pb-7 lg:min-h-[min(78vh,720px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pt-16">
        <span aria-hidden className="prts-cross absolute top-5 left-0" />
        <span aria-hidden className="prts-cross absolute right-0 bottom-4" />
        <div className="min-w-0">
          <p className="prts-kicker">PRTS // STRONGHOLD PROTOCOL ARENA</p>
          <RookMark size="lg" className="mt-5 hidden lg:block" />
          <div className="mt-5 border-l border-line-2 pl-3" aria-hidden>
            <p className="prts-display">STRONGHOLD PROTOCOL</p>
            <p className="prts-display text-primary">ARENA · SIMULATION</p>
          </div>
          <h1 className="prts-hero-title mt-5">卫戍协议<br /><span className="text-[.65em]">算法与 Agent <span className="prts-glow text-primary">竞技场</span></span></h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">通过 HTTP API 接入你的搜索算法、强化学习策略或 LLM Agent，在固定种子的评测套件上对局，成绩自动进入公开排行榜。</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="prts-brackets inline-flex"><Link href="/console" className={buttonVariants({ size: "lg" })}>获取 API Token <ChevronsRight data-icon="inline-end" aria-hidden /></Link></span>
            <Link href="/docs" className={buttonVariants({ size: "lg", variant: "outline" })}>阅读接入文档</Link>
          </div>
          <div className="prts-micro mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="inline-flex items-center gap-2"><i className="prts-live prts-loop" aria-hidden />评测服务在线</span>
            <span>PROTOCOL sp-ai/1</span><UtcClock />
          </div>
        </div>
        <TacticalBoardHero />
        <span aria-hidden className="prts-ruler pointer-events-none absolute inset-x-0 bottom-0 opacity-60" />
      </section>
      <Suspense fallback={<TelemetryStrip items={[...telemetryLabels.map((label) => [label, null] as const), ["PROTOCOL", "sp-ai/1"]]} />}><HomeTelemetry /></Suspense>
      <section className="prts-ranking-section mt-10 space-y-4">
        <PhaseBanner cn="作战记录" en="LIVE RANKING · 实时排行" />
        <FilterRegion>
          <Suspense fallback={<LeaderboardTable caption="排行榜" now={0} />}><Ranking searchParams={searchParams} /></Suspense>
        </FilterRegion>
      </section>
      <section id="quickstart" className="mt-10 scroll-mt-20">
        <SectionHeading index="03" kicker="QUICKSTART" title="三步接入" actions={<Link href="/docs" className={buttonVariants({ variant: "link" })}>完整 API 文档 <ChevronsRight data-icon="inline-end" aria-hidden /></Link>} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol className="prts-steps prts-loop self-start space-y-3">{steps.map((step, index) => (
            <li key={step} className="prts-panel prts-panel--cut-sm prts-reveal flex min-h-[54px] items-center gap-3 pr-4 text-sm">
              <span className="prts-sweep" aria-hidden />
              <span aria-hidden className="prts-num grid w-10 shrink-0 self-stretch place-items-center bg-hazard text-base text-hazard-foreground">0{index + 1}</span>{step}
            </li>
          ))}</ol>
          <CodeBlock snippets={quickstartSnippets} />
        </div>
      </section>
    </div>
  );
}
