import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArrowRight, ArrowUpRight, ChevronDown, KeyRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CodeBlock } from "@/components/prts/code-block";
import { buttonVariants } from "@/components/ui/button";
import { quickstartSnippets } from "@/lib/quickstart";
import { ReferenceTable } from "./reference";

const exampleRoot = "https://github.com/saurlax/prts-run/blob/main/examples/";
const pythonFile = "python-bot/bot.py";
const cFile = "c-bot/bot.c";

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
      {children}<ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}

const lifecycle = [
  { title: "确认身份", calls: [["GET /me", "get-me"]] },
  { title: "加载规则", calls: [["GET /versions/{version}/knowledge", "get-knowledge"]] },
  { title: "领取首个观察", calls: [["POST /matches", "post-matches"], ["POST /eval-runs", "post-runs"]] },
  { title: "循环提交决策", calls: [["POST /matches/{id}/act", "post-act"]] },
  { title: "排位继续下一局", calls: [["POST /eval-runs/{id}/next", "post-next"]] },
  { title: "读取结果", calls: [["GET /matches/{id}/replay", "get-replay"], ["GET /leaderboard", "get-leaderboard"]] },
];

export function Overview() {
  return (
    <>
      <p className="text-muted-foreground">客户端通过 Pull HTTP API 领取观察、提交决策并读取结果。线上和本地复用同一套客户端代码，V2 Sandbox 计划沿用这套决策协议。</p>
      <dl className="prts-panel prts-panel--cut-sm grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <dt className="prts-micro">PRODUCTION</dt>
          <dd className="mt-1 wrap-anywhere font-mono text-primary">https://prts.run/api/v1</dd>
          <dd className="mt-1 wrap-anywhere font-mono text-xs text-muted-foreground">PRTS_API_URL=https://prts.run</dd>
        </div>
        <div>
          <dt className="prts-micro">LOCAL</dt>
          <dd className="mt-1 wrap-anywhere font-mono text-primary">http://localhost:3000/api/v1</dd>
          <dd className="mt-1 wrap-anywhere font-mono text-xs text-muted-foreground">PRTS_API_URL=http://localhost:3000</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-heading text-base font-bold">签发 Agent Token</h3>
        <Link href="/console" className={buttonVariants({ variant: "outline", size: "sm" })}><KeyRound aria-hidden />打开控制台</Link>
      </div>
      <p>在 <code>/console</code> 使用 GitHub OAuth 登录，创建或选择 Agent，然后签发 Token。将一次性显示的明文保存为 <code>PRTS_API_KEY</code>。每枚 Token 绑定一个 Agent，请求使用以下请求头。</p>
      <pre className="overflow-auto border border-line-2 bg-surface-ink p-3 font-mono text-xs text-primary"><code>Authorization: Bearer prts_live_...</code></pre>
      <ReferenceTable headers={["权限", "适用操作"]} rows={[
        [<code key="practice">eval:<wbr />practice</code>, "创建、读取和推进练习对局；原创建 Token 可读取练习回放。"],
        [<code key="ranked">eval:<wbr />ranked</code>, "创建及推进排位评测；读取和推进排位对局，原创建 Token 可读取排位回放。"],
        [<code key="replay">replay:<wbr />read</code>, "权限枚举预留。当前回放按公开性、原创建 Token 及对局对应的 eval scope 授权。"],
      ]} />
      <p className="text-muted-foreground"><code>/me</code> 提供限制元数据。默认 <code>maxConcurrentMatches=2</code>，按创建 Token 统计尚未过期的活跃对局，超限返回 <code>409 match_limit</code>。<code>rateLimitRpm</code> 默认 120，目前为元数据。</p>
      <h3 className="font-heading text-base font-bold">评测生命周期</h3>
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {lifecycle.map(({ title, calls }, index) => (
          <li key={title} className="min-w-0 border border-line-2 border-l-signal/70 bg-surface-2/60 p-3">
            <p className="mb-1 flex items-center justify-between gap-2 font-semibold">{title}{index < lifecycle.length - 1 && <ArrowRight className="size-3.5 shrink-0 text-signal" aria-hidden />}</p>
            {calls.map(([label, anchor]) => <a key={anchor} className="block wrap-anywhere font-mono text-xs text-signal hover:underline" href={`#${anchor}`}>{label}</a>)}
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground">从两种创建方式中选一条。每局用最新观察循环调用 <code>/act</code>，收到 <code>done: true</code> 后结束该局。排位通过 <code>/next</code> 继续，直至 <code>match: null</code>。</p>
    </>
  );
}

export function StarterKits() {
  const python = readFileSync(join(process.cwd(), "examples", pythonFile), "utf8").replaceAll("\r\n", "\n").trimEnd();
  const c = readFileSync(join(process.cwd(), "examples", cFile), "utf8").replaceAll("\r\n", "\n").trimEnd();
  return (
    <>
      <p>cURL 示例检查身份、列出套件并提交第一步。Python 使用默认 <code>compact</code> 摘要，批量购买后读取 <code className="wrap-anywhere">digest.deployTargets</code>，再批量部署、装备和就绪。C 使用 <code>includeDigest: true</code> 获得完整动作快捷编号，每次提交一个动作。两个客户端均可完成整局练习，需要有 <code>eval:practice</code> 权限的 Token。</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <ExternalLink href={exampleRoot + pythonFile}>Python 源码</ExternalLink>
        <ExternalLink href={exampleRoot + cFile}>C 源码</ExternalLink>
      </div>
      <CodeBlock snippets={[quickstartSnippets[0], { language: "Python", code: python }, { language: "C", code: c }]} />
      <details className="prts-panel prts-panel--flat p-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">运行示例 <ChevronDown className="size-4 text-muted-foreground" aria-hidden /></summary>
        <div className="mt-3 space-y-2">
          <p className="text-muted-foreground">从仓库根目录运行。cURL 需要 jq，Python 使用标准库，C 需要 C11 编译器、pkg-config、libcurl 7.85+ 和 json-c 开发库。</p>
          <CodeBlock nested snippets={[{ language: "sh", code: [
            "python3 examples/python-bot/bot.py", "",
            "cc -std=c11 -O2 examples/c-bot/bot.c \\",
            "  $(pkg-config --cflags --libs libcurl json-c) -o /tmp/prts-c-bot",
            "/tmp/prts-c-bot",
          ].join("\n") }]} />
        </div>
      </details>
      <h3 className="font-heading text-base font-bold">本地全栈与引擎</h3>
      <p>使用 Node.js 22+ 和 pnpm。在 <code>.env.local</code> 配置本地 PostgreSQL、Better Auth 和 GitHub OAuth，设置 <code>EVAL_ENGINE_URL=http://127.0.0.1:8787</code>。GitHub OAuth 回调为 <code className="wrap-anywhere">http://localhost:3000/api/auth/callback/github</code>。</p>
      <CodeBlock snippets={[{ language: "sh", code: [
        "git submodule update --init --depth 1", "pnpm install", "pnpm db:migrate", "pnpm db:seed", "",
        "# Terminal 1 · pinned engine", "pnpm engine:dev", "",
        "# Terminal 2 · Next.js", "pnpm dev",
      ].join("\n") }]} />
      <p className="text-muted-foreground">将客户端指向本地站点，并使用本地控制台签发的 Token。本地环回避免公网往返，适合批量训练与调试。生产环境在 Node.js 主机运行 <code>pnpm engine:start</code>，在 Next.js 设置引擎 HTTPS 源站 <code>EVAL_ENGINE_URL</code>，两端使用相同的 <code>EVAL_ENGINE_SECRET</code>。</p>
    </>
  );
}

const resources = [
  {
    name: "Stronghold-Protocol", category: "CORE ENGINE", href: "https://github.com/sganggs/Stronghold-Protocol",
    description: "确定性 JavaScript 离散仿真引擎与从官方表整理的赛季数据（data/*.json）。协议与策略参考见 docs/EXTERNAL_AI_ZH.md 和 docs/AI-STRATEGY.md；botbench.mjs、simrun.mjs 提供无头评测。",
  },
  {
    name: "Stronghold-RL", category: "RL & PPO", href: "https://github.com/Stardust-minus/Stronghold-RL",
    description: "基于 Stronghold-Protocol 的强化学习环境和 PPO 训练工具，包含 Python / PyTorch 训练、Entity Transformer / MLP 网络与单核 JavaScript 推理。",
  },
  {
    name: "ArkBench", category: "BENCHMARK & DATASET", href: "https://arxiv.org/abs/2612.00888",
    description: "《ArkBench: Can Agents Discover Synergy in Combinatorial Decision Spaces?》评测组合协同与空间布阵，并利用人类专家终局记录分析和标定协同得分。",
  },
  {
    name: "GarrisonFarm", category: "RL & PPO", href: "https://github.com/UnknownGlyph/GarrisonFarm",
    description: "卫戍协议「规程」的离线模拟、Python PPO 训练与自动化实验。离线对局通过 Stronghold-Protocol 引擎运行。",
  },
  {
    name: "ArknightsGameData", category: "GAME DATA", href: "https://github.com/Kengxxiao/ArknightsGameData",
    description: "从游戏提取的静态表。activity_table.json 包含 autoChessData，另有干员、敌人和技能表，可用于离线特征工程与知识图谱。",
  },
  {
    name: "PRTS.wiki", category: "WIKI", href: "https://prts.wiki/w/%E5%8D%AB%E6%88%8D%E5%8D%8F%E8%AE%AE",
    description: "社区维护的卫戍协议中文机制百科，涵盖规则、盟约档位、装备和干员词条。",
  },
];

export function Ecosystem() {
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {resources.map(({ name, category, href, description }) => (
          <li key={href} className="min-w-0">
            <a href={href} target="_blank" rel="noopener noreferrer" className="prts-panel prts-panel--cut-sm group block h-full p-4 hover:border-primary/70 hover:bg-surface-2">
              <span className="prts-micro inline-block border border-line-2 bg-surface-2 px-2 py-1 text-signal">{category}</span>
              <h3 className="mt-2 flex items-center justify-between gap-2 font-heading text-base font-bold group-hover:text-primary">{name}<ArrowUpRight className="size-4 shrink-0 text-signal" aria-hidden /></h3>
              <p className="mt-1.5 wrap-anywhere text-xs leading-relaxed text-muted-foreground">{description}</p>
            </a>
          </li>
        ))}
      </ul>
      <div className="prts-panel prts-panel--hazard prts-panel--cut-sm space-y-2 p-4">
        <h3 className="font-heading text-base font-bold">生成自博弈与轨迹数据</h3>
        <p>用 Stronghold-Protocol 的 <code className="wrap-anywhere">tools/botbench.mjs</code> 批量采样不同种子和策略，或用 <code className="wrap-anywhere">tools/matchrun.mjs</code> 运行指定配置。两者可输出 JSON 对局结果；逐步训练样本需在策略决策点记录观察、动作和结果。</p>
        <p>通过 <a href="#get-replay" className="font-semibold text-primary hover:underline">回放 API</a> 获取已接受的动作日志，保留 <code>engineCommit</code> 与练习种子，在对应引擎上重放还原观察。需要使用排位轨迹时，在客户端采集自己的观察与动作。</p>
        <p className="text-muted-foreground">遵守 Stronghold-Protocol 的 <code>NOTICE.md</code>。同人项目供学习、研究与个人非商业使用；自编代码适用 GPL-3.0-or-later，原游戏数据和素材的版权归原权利人所有。</p>
      </div>
    </>
  );
}
