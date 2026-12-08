// Deterministic sample data for the spectator components: visual checks, docs and component tests.
// Not imported by production code.

import type {
  AgentDetailView, BattleReportView, BoardGeometryView, BoardTileView, BoardUnitView, BondStatusView, MatchMetaView,
  PieceView, RunDetailView, RunMatchStatus, ShopView, SpectatorFrameView, StepActionView,
} from "./types";

const ROAD: Array<[number, number]> = [[12, 0], [12, 1], [11, 1], [10, 1], [10, 2], [10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 8], [10, 9], [10, 10], [9, 0], [9, 1]];
const HIGH: Array<[number, number]> = [[12, 3], [12, 4], [12, 5], [12, 6], [9, 4], [9, 5], [9, 6], [9, 7], [9, 8]];

function sampleTiles(): BoardTileView[] {
  const key = (r: number, c: number) => `${r},${c}`;
  const road = new Set(ROAD.map(([r, c]) => key(r, c)));
  const high = new Set(HIGH.map(([r, c]) => key(r, c)));
  const tiles: BoardTileView[] = [];
  for (let row = 9; row <= 12; row++) {
    for (let col = 0; col <= 10; col++) {
      const k = key(row, col);
      if ((row === 12 || row === 9) && col === 0) tiles.push({ row, col, terrain: "spawn", label: row === 12 ? "A" : "B" });
      else if (row === 10 && col === 10) tiles.push({ row, col, terrain: "goal" });
      else if (road.has(k)) tiles.push({ row, col, terrain: "road" });
      else if (row === 11 && col === 5) tiles.push({ row, col, terrain: "blocked" });
      else if (row === 12 && col === 9) tiles.push({ row, col, terrain: "water" });
      else if (high.has(k)) tiles.push({ row, col, terrain: "high", deploy: "ranged" });
      else tiles.push({ row, col, terrain: "ground", deploy: col >= 2 ? "melee" : null });
    }
  }
  return tiles;
}

export const sampleGeometry: BoardGeometryView = {
  rows: [9, 12],
  cols: [0, 10],
  tiles: sampleTiles(),
  routes: [
    [[12, 0], [12, 1], [10, 1], [10, 10]],
    [[9, 0], [9, 1], [10, 1]],
  ],
};

type Plan = { round: number; unit: BoardUnitView };
const deployments: Plan[] = [
  { round: 1, unit: { uid: "u1", kind: "chess", id: "char_102_texas", name: "德克萨斯", tier: 2, row: 11, col: 2, dir: "RIGHT" } },
  { round: 1, unit: { uid: "u2", kind: "chess", id: "char_103_angel", name: "能天使", tier: 4, row: 12, col: 4, dir: "DOWN", items: [{ id: "eq_1", name: "战术目镜" }] } },
  { round: 2, unit: { uid: "u3", kind: "chess", id: "char_202_demkni", name: "塞雷娅", tier: 5, row: 11, col: 6, dir: "DOWN", elite: true, details: ["重装 · 守护者"] } },
  { round: 2, unit: { uid: "u4", kind: "chess", id: "char_2013_cerber", name: "清流", tier: 3, row: 9, col: 5, dir: "UP" } },
  { round: 3, unit: { uid: "u5", kind: "chess", id: "char_003_kalts", name: "凯尔希", tier: 6, row: 11, col: 8, dir: "LEFT", items: [{ id: "eq_2", name: "医疗模块" }, { id: "eq_3", name: "加固装甲" }] } },
  { round: 3, unit: { uid: "t1", kind: "token", id: "token_mon3tr", name: "Mon3tr", shortName: "M3", row: 11, col: 9, dir: "LEFT", ownerUid: "u5" } },
  { round: 4, unit: { uid: "u6", kind: "chess", id: "char_350_surtr", name: "史尔特尔", tier: 6, row: 11, col: 4, dir: "RIGHT", elite: true, items: [{ id: "eq_4", name: "源石剑" }, { id: "eq_5", name: "战术耳机" }, { id: "eq_6", name: "能量核心" }, { id: "eq_7", name: "护符" }] } },
  { round: 4, unit: { uid: "u7", kind: "chess", id: "char_2014_nian", name: "艾雅法拉", tier: 5, row: 9, col: 7, dir: "UP", standIn: true } },
];

const handPool: PieceView[] = [
  { uid: "h1", kind: "chess", id: "char_1", name: "芬", tier: 1 },
  { uid: "h2", kind: "chess", id: "char_2", name: "炎熔", tier: 1 },
  { uid: "h3", kind: "item", id: "item_1", name: "强化剂" },
  { uid: "h4", kind: "chess", id: "char_3", name: "红豆", tier: 2, elite: true },
];

function shopFor(round: number, step: number): ShopView {
  const names = [["芙蓉", 1], ["米格鲁", 1], ["梓兰", 2], ["白面鸮", 3], ["陈", 5], ["澄闪", 4]] as const;
  return {
    level: Math.min(6, 1 + Math.floor(round / 2)),
    maxLevel: 6,
    upgradePrice: 4 + round,
    refreshPrice: 2,
    frozen: round === 3,
    slots: names.slice(0, 5).map(([name, tier], index) => ({
      index, kind: "chess" as const, id: `shop_${round}_${index}`, name, tier, price: tier + (tier >= 5 ? 1 : 0),
      sold: index < step - 1, frozen: round === 3 && index === 4,
    })),
  };
}

function bondsFor(units: BoardUnitView[]): BondStatusView[] {
  const has = (...uids: string[]) => units.filter((unit) => uids.includes(unit.uid)).length;
  return [
    { id: "b_penguin", name: "企鹅物流", count: has("u1", "u2") + (units.length > 4 ? 1 : 0), thresholds: [2, 4] },
    { id: "b_rhine", name: "莱茵生命", count: has("u3", "u4", "u7"), thresholds: [3, 6] },
    { id: "b_guard", name: "守护", count: has("u3", "u5", "t1"), thresholds: [2, 4, 6] },
    { id: "b_caster", name: "术师", count: has("u4", "u6", "u7"), thresholds: [3, 6] },
    { id: "b_banned", name: "深海猎人", count: 1, thresholds: [3], off: true },
  ];
}

function battleFor(round: number, units: BoardUnitView[]): BattleReportView {
  const total = 12 + round * 4;
  const leaks = round === 2 ? [{ enemyKey: "enemy_1007_slime", name: "源石虫", count: 2, counted: 1, gates: ["A"] }]
    : round === 4 ? [{ enemyKey: "enemy_1011_wizard", name: "术师", count: 1, counted: 1, gates: ["B"] }] : [];
  const leaked = leaks.reduce((sum, leak) => sum + leak.count, 0);
  return {
    round, boss: round === 6, lp: 30 - (round >= 2 ? 1 : 0) - (round >= 4 ? 2 : 0), lpLoss: round === 2 ? 1 : round === 4 ? 2 : 0,
    killed: total - leaked, total, leaks,
    units: units.map((unit, i) => ({
      uid: unit.uid, id: unit.id, name: unit.name, kind: unit.kind,
      dmg: Math.round((7 - i) * 800 * (1 + round * .3) + (unit.tier ?? 1) * 260),
      kills: Math.max(0, 6 - i), taken: unit.uid === "u3" ? 5200 + round * 600 : Math.round(400 + i * 180),
      heal: unit.uid === "u5" ? 3100 + round * 400 : unit.uid === "u3" ? 900 : 0,
    })).sort((a, b) => b.dmg - a.dmg),
  };
}

function buildFrames(rounds = 6): SpectatorFrameView[] {
  const frames: SpectatorFrameView[] = [];
  let step = 0;
  let funds = 6;
  let lastBattle: BattleReportView | null = null;
  for (let round = 1; round <= rounds; round++) {
    const deployedBefore = deployments.filter((plan) => plan.round < round).map((plan) => plan.unit);
    const arriving = deployments.filter((plan) => plan.round === round).map((plan) => plan.unit);
    for (let prep = 0; prep < 4; prep++) {
      const placed = arriving.slice(0, Math.max(0, prep - 1));
      const units = [...deployedBefore, ...placed];
      const handCount = Math.min(handPool.length, 1 + ((round + prep) % 4));
      const hand: Array<PieceView | null> = Array.from({ length: 10 }, (_, i) => (i < handCount ? handPool[i] : null));
      const temp: Array<PieceView | null> = Array.from({ length: 5 }, (_, i) => (i === 0 && round > 2 ? { uid: "tmp1", kind: "item", id: "item_2", name: "战术耳机" } : null));
      const target = arriving[prep - 2];
      const action: StepActionView = {
        step, round, phase: "PREP", decisionMs: 380 + ((step * 137) % 900), inputTokens: 5200 + step * 41, outputTokens: 180 + ((step * 53) % 260),
        intents: prep === 0 ? [{ type: "g.buy", label: `购买 1 号位 · ${shopFor(round, 1).slots[0]?.name}`, status: "ok" }, { type: "g.buy", label: "购买 2 号位 · 米格鲁", status: step % 5 === 0 ? "rejected" : "ok", detail: step % 5 === 0 ? "NO_FUNDS" : null }]
          : prep === 1 ? [{ type: "g.levelUp", label: "升级调度中心", status: "ok" }]
            : target ? [{ type: "g.move", label: `部署 ${target.name} → (${target.row},${target.col}) ${target.dir}`, status: "ok", tiles: [[target.row, target.col]] }]
              : [{ type: "g.ready", label: "准备就绪", status: "ok" }],
        plan: prep === 0 ? `bonds: 企鹅物流 / 莱茵生命 · keep ${handCount} · buy 2` : null,
        note: prep === 3 && round === 2 ? "前排承伤不足，下回合优先补塞雷娅位置的治疗覆盖。" : null,
      };
      frames.push({
        step, round, phase: "PREP", lp: lastBattle?.lp ?? 30, funds: Math.max(0, funds - prep * 2),
        boss: round >= 5 ? { name: "“大君之赐”", hpRatio: round === 5 ? 1 : .42, damageShare: round === 5 ? 0 : .31 } : null,
        units, hand, temp, shop: shopFor(round, prep), bonds: bondsFor(units), deployCount: units.filter((unit) => unit.kind === "chess").length, deployCap: 3 + round,
        lastBattle, action,
      });
      step++;
    }
    const units = [...deployedBefore, ...arriving];
    lastBattle = battleFor(round, units);
    frames.push({
      step, round, phase: round >= 5 ? "FINAL_ASSAULT" : "COMBAT", lp: lastBattle.lp, funds: 0,
      boss: round >= 5 ? { name: "“大君之赐”", hpRatio: round === 5 ? .64 : .18, damageShare: round === 5 ? .22 : .38 } : null,
      units, hand: frames[frames.length - 1].hand, temp: frames[frames.length - 1].temp, shop: null, bonds: bondsFor(units),
      deployCount: units.filter((unit) => unit.kind === "chess").length, deployCap: 3 + round, lastBattle, action: null,
    });
    step++;
    funds = 6 + round * 2;
  }
  return frames;
}

export const sampleFrames: SpectatorFrameView[] = buildFrames();

export const sampleMatchMeta: MatchMetaView = {
  id: "7d0c6c1e-0000-4000-8000-000000000007",
  access: "REPLAY",
  agent: { name: "Kal'tsit Planner", slug: "kaltsit-planner", owner: "saurlax", category: "llm" },
  suite: { id: "sp-0.2-normal", name: "卫戍协议 · 标准套件", difficulty: "NORMAL", gameVersion: "0.2.2" },
  runId: "1f3e9a52-0000-4000-8000-000000000001",
  runMatchIndex: 6,
  runTotalMatches: 20,
  kind: "ranked",
  verificationTier: "api_self_reported",
  gameMode: "solo",
  difficulty: "NORMAL",
  outcome: "WIN",
  startedAt: "2026-12-07T12:40:00.000Z",
  finishedAt: "2026-12-07T12:58:00.000Z",
  frameCount: sampleFrames.length,
  maxLp: 30,
  board: sampleGeometry,
  summary: { roundsPassed: 6, finalLp: 27, bossDamageShare: .38, leaksTotal: 3, totalCalls: 24, totalDecisionMs: 19_800, inputTokens: 142_000, outputTokens: 6_400, endReason: "victory" },
};

const statuses: RunMatchStatus[] = ["WIN", "WIN", "LOSS", "WIN", "TIMEOUT", "WIN", "WIN", "LOSS", "WIN", "WIN", "WIN", "LIVE", "LIVE", "QUEUED", "QUEUED", "QUEUED", "QUEUED", "QUEUED", "QUEUED", "QUEUED"];

export const sampleRun: RunDetailView = {
  id: "1f3e9a52-0000-4000-8000-000000000001",
  suite: sampleMatchMeta.suite!,
  agent: sampleMatchMeta.agent,
  agentVersionTag: "v0.4.1",
  verificationTier: "api_self_reported",
  status: "running",
  totalMatches: 20,
  completedMatches: 11,
  winCount: 8,
  winRate: 8 / 11,
  avgRoundsPassed: 14.6,
  avgBossDamageShare: .274,
  avgFinalLp: 18.2,
  avgLeaks: 4.1,
  avgDecisionMs: 812,
  totalInputTokens: 1_820_000,
  totalOutputTokens: 74_300,
  compositeScore: 71.38,
  startedAt: "2026-12-07T12:10:00.000Z",
  completedAt: null,
  matches: statuses.map((status, index) => ({
    id: `match-${index}`, index, status,
    currentRound: status === "LIVE" ? 9 + index % 3 : null,
    roundsPassed: status === "QUEUED" || status === "LIVE" ? null : status === "WIN" ? 18 : 9 + index % 5,
    finalLp: status === "WIN" ? 12 + (index * 3) % 15 : status === "QUEUED" || status === "LIVE" ? null : 0,
    bossDamageShare: status === "WIN" ? .22 + (index % 4) * .05 : status === "QUEUED" || status === "LIVE" ? null : .08,
    spectatable: status !== "QUEUED",
  })),
};

export const sampleAgentDetail: AgentDetailView = {
  agent: {
    id: "agent-001",
    name: "Kal'tsit Planner",
    slug: "kaltsit-planner",
    owner: "saurlax",
    category: "llm",
    description: "基于分层规划与局面评估的卫戍协议自动策略代理，支持动态羁绊切换与后期首领集火调度。",
    language: "TypeScript",
    modelName: "claude-sonnet-4",
    repoUrl: "https://github.com/saurlax/kaltsit-planner",
    isPublic: true,
    archivedAt: null,
    createdAt: "2026-11-18T08:00:00.000Z",
  },
  isOwner: true,
  standings: [
    {
      id: "st-1",
      suite: { id: "sp-0.2-normal", name: "卫戍协议 · 标准套件", difficulty: "NORMAL", gameVersion: "0.2.2" },
      bestRunId: "run-best-normal",
      verificationTier: "api_self_reported",
      compositeScore: 812.45,
      winRate: 0.85,
      avgBossDamageShare: 0.68,
      avgRoundsPassed: 14.2,
      avgDecisionMs: 742,
      updatedAt: "2026-12-07T11:30:00.000Z",
    },
    {
      id: "st-2",
      suite: { id: "sp-0.2-hard", name: "卫戍协议 · 险境套件", difficulty: "HARD", gameVersion: "0.2.2" },
      bestRunId: "run-best-hard",
      verificationTier: "sandbox_verified",
      compositeScore: 674.1,
      winRate: 0.65,
      avgBossDamageShare: 0.54,
      avgRoundsPassed: 13.8,
      avgDecisionMs: 615,
      updatedAt: "2026-12-06T20:15:00.000Z",
    },
  ],
  liveRuns: [
    {
      id: sampleRun.id,
      suite: sampleRun.suite,
      agentVersionTag: sampleRun.agentVersionTag,
      verificationTier: "api_self_reported",
      status: "running",
      totalMatches: 20,
      completedMatches: 11,
      winCount: 8,
      winRate: 8 / 11,
      avgRoundsPassed: 14.6,
      avgBossDamageShare: 0.274,
      avgDecisionMs: 812,
      compositeScore: null,
      startedAt: sampleRun.startedAt,
      completedAt: null,
      canSpectate: true,
    },
  ],
  runs: [
    {
      id: sampleRun.id,
      suite: sampleRun.suite,
      agentVersionTag: "v0.4.1",
      verificationTier: "api_self_reported",
      status: "running",
      totalMatches: 20,
      completedMatches: 11,
      winCount: 8,
      winRate: 8 / 11,
      avgRoundsPassed: 14.6,
      avgBossDamageShare: 0.274,
      avgDecisionMs: 812,
      compositeScore: null,
      startedAt: "2026-12-07T12:10:00.000Z",
      completedAt: null,
      canSpectate: true,
    },
    {
      id: "run-best-normal",
      suite: sampleRun.suite,
      agentVersionTag: "v0.4.0",
      verificationTier: "api_self_reported",
      status: "completed",
      totalMatches: 20,
      completedMatches: 20,
      winCount: 17,
      winRate: 0.85,
      avgRoundsPassed: 14.2,
      avgBossDamageShare: 0.68,
      avgDecisionMs: 742,
      compositeScore: 812.45,
      startedAt: "2026-12-07T09:10:00.000Z",
      completedAt: "2026-12-07T11:30:00.000Z",
      canSpectate: true,
    },
    {
      id: "run-best-hard",
      suite: { id: "sp-0.2-hard", name: "卫戍协议 · 险境套件", difficulty: "HARD", gameVersion: "0.2.2" },
      agentVersionTag: "v0.3.9",
      verificationTier: "sandbox_verified",
      status: "completed",
      totalMatches: 20,
      completedMatches: 20,
      winCount: 13,
      winRate: 0.65,
      avgRoundsPassed: 13.8,
      avgBossDamageShare: 0.54,
      avgDecisionMs: 615,
      compositeScore: 674.1,
      startedAt: "2026-12-06T18:00:00.000Z",
      completedAt: "2026-12-06T20:15:00.000Z",
      canSpectate: false,
    },
    {
      id: "run-aborted-01",
      suite: sampleRun.suite,
      agentVersionTag: "v0.3.8",
      verificationTier: "api_self_reported",
      status: "aborted",
      totalMatches: 20,
      completedMatches: 4,
      winCount: 2,
      winRate: 0.5,
      avgRoundsPassed: 10.5,
      avgBossDamageShare: 0.12,
      avgDecisionMs: 930,
      compositeScore: null,
      startedAt: "2026-12-05T15:00:00.000Z",
      completedAt: "2026-12-05T15:30:00.000Z",
      canSpectate: true,
    },
  ],
  practices: [
    { id: "prac-1", gameMode: "solo", difficulty: "NORMAL", status: "LIVE", roundsPassed: null, startedAt: "2026-12-07T12:55:00.000Z" },
    { id: "prac-2", gameMode: "solo", difficulty: "HARD", status: "WIN", roundsPassed: 15, startedAt: "2026-12-07T08:15:00.000Z" },
    { id: "prac-3", gameMode: "solo", difficulty: "ABYSS", status: "LOSS", roundsPassed: 11, startedAt: "2026-12-06T22:00:00.000Z" },
  ],
  suiteFilter: [
    { label: "全部套件", href: "/agents/kaltsit-planner", current: true },
    { label: "标准套件", href: "/agents/kaltsit-planner?suite=sp-0.2-normal", current: false, difficulty: "NORMAL" },
    { label: "险境套件", href: "/agents/kaltsit-planner?suite=sp-0.2-hard", current: false, difficulty: "HARD" },
  ],
  statusFilter: [
    { label: "全部状态", href: "/agents/kaltsit-planner", current: true },
    { label: "评测中", href: "/agents/kaltsit-planner?status=running", current: false },
    { label: "已完成", href: "/agents/kaltsit-planner?status=completed", current: false },
    { label: "已中止", href: "/agents/kaltsit-planner?status=aborted", current: false },
  ],
  pagination: {
    page: 1,
    totalRuns: 24,
    hasMore: true,
    prevHref: null,
    nextHref: "/agents/kaltsit-planner?page=2",
  },
};
