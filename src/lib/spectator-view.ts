import { getRunStatusMeta, safeHttpUrl } from "@/components/spectator/format";
import type {
  AgentDetailView, AgentRunItemView, BattleReportView, BoardGeometryView, BoardUnitView, IntentView, MatchMetaView,
  MatchOutcome, PieceView, RunDetailView, RunMatchStatus, RunMatchSummaryView, SpectatorFrameView, StepActionView,
} from "@/components/spectator/types";
import { EVAL_RUN_STATUSES, type EvalRunStatus } from "@/db/schema";
import type { DeployField, SpectatorAction, SpectatorBattle, SpectatorFrame, SpectatorPiece } from "@/lib/match-frames";
import type { SpectatorAgentDetail, SpectatorMatchDetail, SpectatorRunDetail } from "@/lib/spectator";
import type { SpectatorBoardLayout, SpectatorCatalog } from "@/lib/spectator-catalog";

type MatchState = Pick<SpectatorMatchDetail["match"], "status" | "victory" | "endReason">;

export function matchStatus({ status, victory, endReason }: MatchState): Exclude<RunMatchStatus, "QUEUED"> {
  return status === "active" ? "LIVE" : terminalOutcome({ status, victory, endReason });
}

function terminalOutcome({ status, victory, endReason }: MatchState): MatchOutcome {
  if (status === "error") return "ERROR";
  if (status === "timeout" || endReason === "timeout" || endReason === "step_limit") return "TIMEOUT";
  if (status === "aborted" || endReason === "cancelled") return "ABORTED";
  return victory ? "WIN" : "LOSS";
}

type AgentViewOptions = {
  suiteId?: string;
  status?: EvalRunStatus;
  page: number;
  availableSuites: SpectatorAgentDetail["availableSuites"];
};

export function toAgentDetailView(data: SpectatorAgentDetail, { suiteId, status, page, availableSuites }: AgentViewOptions): AgentDetailView {
  const { agent, isOwner, standings, totalRuns, hasMore, limit } = data;
  const lastPage = Math.max(1, Math.ceil(totalRuns / limit));
  const path = `/agents/${encodeURIComponent(agent.slug)}`;
  function href(suiteId?: string, status?: EvalRunStatus, page = 1) {
    const query = new URLSearchParams();
    if (suiteId) query.set("suite", suiteId);
    if (status) query.set("status", status);
    if (page > 1) query.set("page", String(page));
    return query.size ? `${path}?${query}` : path;
  }

  function runItem(run: SpectatorAgentDetail["runs"][number]): AgentRunItemView {
    return {
      id: run.id, suite: run.suite, agentVersionTag: run.agentVersionTag, verificationTier: run.verificationTier,
      status: run.status, totalMatches: run.totalMatches, completedMatches: run.completedMatches, winCount: run.winCount,
      winRate: run.winRate, avgRoundsPassed: run.avgRoundsPassed, avgBossDamageShare: run.avgBossDamageShare,
      avgDecisionMs: run.avgDecisionMs, compositeScore: run.compositeScore, startedAt: run.startedAt.toISOString(),
      completedAt: run.completedAt?.toISOString() ?? null,
      canSpectate: run.canSpectate && run.verificationTier !== "sandbox_verified",
    };
  }

  return {
    agent: { ...agent, repoUrl: safeHttpUrl(agent.repoUrl)?.href ?? null,
      archivedAt: agent.archivedAt?.toISOString() ?? null, createdAt: agent.createdAt.toISOString() },
    isOwner,
    standings: standings.map(standing => ({
      id: standing.id, suite: standing.suite, bestRunId: standing.bestRunId, verificationTier: standing.verificationTier,
      compositeScore: standing.compositeScore, winRate: standing.winRate, avgBossDamageShare: standing.avgBossDamageShare,
      avgRoundsPassed: standing.avgRoundsPassed, avgDecisionMs: standing.avgDecisionMs, updatedAt: standing.updatedAt.toISOString(),
    })),
    liveRuns: data.liveRuns.map(runItem),
    runs: data.runs.map(runItem),
    practices: isOwner ? data.practices.map(match => ({
      id: match.id, gameMode: match.gameMode, difficulty: match.difficulty, status: matchStatus(match),
      roundsPassed: match.roundsPassed, startedAt: match.startedAt.toISOString(),
    })) : [],
    suiteFilter: [
      { label: "全部套件", href: href(undefined, status), current: !suiteId },
      ...availableSuites.map(suite => ({
        label: suite.name, difficulty: suite.difficulty, href: href(suite.id, status), current: suite.id === suiteId,
      })),
    ],
    statusFilter: [
      { label: "全部状态", href: href(suiteId), current: !status },
      ...EVAL_RUN_STATUSES.map(value => ({
        label: getRunStatusMeta(value).cn, href: href(suiteId, value), current: value === status,
      })),
    ],
    pagination: { page, totalRuns, hasMore, prevHref: page > 1 ? href(suiteId, status, Math.min(page - 1, lastPage)) : null,
      nextHref: hasMore ? href(suiteId, status, page + 1) : null },
  };
}

export function toRunDetailView({ run, matches }: SpectatorRunDetail): RunDetailView {
  const byIndex = new Map(matches.map(match => [match.runMatchIndex, match]));
  const { agent, suite } = run;
  return {
    id: run.id, agent: { name: agent.name, slug: agent.slug, category: agent.category },
    suite: { id: suite.id, name: suite.name, difficulty: suite.difficulty, gameVersion: suite.gameVersion },
    agentVersionTag: run.agentVersionTag, verificationTier: run.verificationTier,
    status: run.status === "aborted" || run.status === "expired" ? "failed" : run.status,
    totalMatches: run.totalMatches, completedMatches: run.completedMatches, winCount: run.winCount,
    winRate: run.winRate, avgRoundsPassed: run.avgRoundsPassed, avgBossDamageShare: run.avgBossDamageShare,
    avgFinalLp: run.avgFinalLp, avgLeaks: run.avgLeaks, avgDecisionMs: run.avgDecisionMs,
    totalInputTokens: run.totalInputTokens, totalOutputTokens: run.totalOutputTokens,
    compositeScore: run.compositeScore, startedAt: run.startedAt.toISOString(),
    completedAt: run.completedAt?.toISOString() ?? null,
    matches: Array.from({ length: run.totalMatches }, (_, index): RunMatchSummaryView => {
      const match = byIndex.get(index);
      if (!match) return { id: `queued-${index}`, index, status: "QUEUED", spectatable: false };
      return {
        id: match.id, index, status: matchStatus(match), currentRound: match.currentRound,
        roundsPassed: match.roundsPassed, finalLp: match.finalLp, bossDamageShare: match.bossDamageShare,
        spectatable: run.canSpectate && run.verificationTier !== "sandbox_verified",
      };
    }),
  };
}

type MatchMetaSource = Omit<SpectatorMatchDetail, "catalog" | "latestStep">;

export function toMatchMetaView(detail: MatchMetaSource, finalFrame?: Pick<SpectatorFrame, "maxLp" | "result"> | null): MatchMetaView {
  const { match, run, suite, agent, frameCount, boardLayout } = detail;
  const status = matchStatus(match);
  const verificationTier = run?.verificationTier ?? "api_self_reported";
  const access = !detail.canSpectate || verificationTier === "sandbox_verified" ? "SANDBOX_LOCKED"
    : status === "LIVE" ? "LIVE" : detail.hasFrames ? "REPLAY" : "LEGACY_NO_FRAMES";
  const result = access === "REPLAY" ? finalFrame?.result?.metrics : null;
  return {
    id: match.id, access, kind: match.kind, verificationTier,
    agent: agent ? { name: agent.name, slug: agent.slug, category: agent.category } : { name: "已删除的 Agent", slug: "" },
    suite: suite && { id: suite.id, name: suite.name, difficulty: suite.difficulty, gameVersion: suite.gameVersion },
    runId: run?.id, runMatchIndex: match.runMatchIndex, runTotalMatches: run?.totalMatches,
    ...(match.kind === "practice" && detail.canSpectate && verificationTier !== "sandbox_verified" &&
      match.seed != null ? { seed: match.seed } : {}),
    gameMode: match.gameMode, difficulty: match.difficulty, outcome: status === "LIVE" ? null : status,
    startedAt: match.startedAt.toISOString(), finishedAt: match.finishedAt?.toISOString() ?? null,
    frameCount: access === "SANDBOX_LOCKED" ? 0 : frameCount,
    maxLp: access === "SANDBOX_LOCKED" ? null : finalFrame?.maxLp,
    board: access !== "SANDBOX_LOCKED" && boardLayout ? geometry(boardLayout, "normal") : null,
    summary: {
      roundsPassed: match.roundsPassed ?? result?.roundsPassed, finalLp: match.finalLp ?? result?.finalLP,
      bossDamageShare: match.bossDamageShare ?? result?.bossDamageShare, leaksTotal: match.leaksTotal ?? result?.leaksTotal,
      hiddenCleared: match.hiddenCleared ?? result?.hiddenCleared, totalCalls: match.totalCalls,
      totalDecisionMs: match.totalDecisionMs, inputTokens: match.inputTokens, outputTokens: match.outputTokens,
      endReason: match.endReason,
    },
  };
}

function geometry(layout: SpectatorBoardLayout, field: DeployField, overrides?: SpectatorFrame["deployOverrides"]): BoardGeometryView {
  const grid = layout.fields[field];
  const { rowStart, colStart } = layout;
  const deploy = new Map(overrides?.map(tile => [`${tile.row},${tile.col}`, tile.deployable]));
  return {
    rows: [rowStart, rowStart + grid.length - 1], cols: [colStart, colStart + (grid[0]?.length ?? 1) - 1],
    routes: layout.routes?.[field],
    tiles: grid.flatMap((row, r) => row.map((tile, c) => {
      const position = { row: rowStart + r, col: colStart + c };
      const key = `${position.row},${position.col}`;
      return { ...position, terrain: tile.terrain === "unknown" ? "ground" : tile.terrain,
        deploy: deploy.has(key) ? deploy.get(key) : tile.deployable };
    })),
  };
}

type DirectIntent = Extract<SpectatorAction, { mode: "direct" }>["intents"][number];
const intentLabels: Readonly<Record<string, string>> = {
  "g.band": "选择策略", "g.bandSkip": "跳过策略", "g.bandFocus": "调整策略", "g.choice": "选择卡牌",
  "g.offer": "领取奖励", "g.offerRefresh": "刷新奖励", "g.buy": "购买", "g.sell": "出售",
  "g.move": "移动", "g.refresh": "刷新商店", "g.freeze": "切换冻结", "g.levelUp": "升级商店",
  "g.equip": "装备", "g.unequip": "卸下装备", "g.art": "使用技艺", "g.destroy": "销毁", "g.reward": "选择奖励", "g.ready": "准备",
};

function intentView(intent: DirectIntent): IntentView {
  const tiles: [number, number][] = [];
  if ("to" in intent && intent.to?.area === "board" && "row" in intent.to && intent.to.row != null && intent.to.col != null) {
    tiles.push([intent.to.row, intent.to.col]);
  } else if ("row" in intent && "col" in intent && typeof intent.row === "number" && typeof intent.col === "number") {
    tiles.push([intent.row, intent.col]);
  }
  const index = "slot" in intent ? intent.slot : "idx" in intent ? intent.idx : undefined;
  const slot = typeof index === "number" ? ` ${index + 1} 号位` : "";
  const shortcut = "id" in intent && intent.id ? ` ${intent.id}` : "";
  return { type: intent.type, status: "ok", label: `${intentLabels[intent.type] ?? (intent.type === "shortcut" ? "快捷指令" : "提交操作")}${slot}${shortcut}`,
    ...(tiles.length > 0 ? { tiles } : {}) };
}

function actionView(frame: SpectatorFrame): StepActionView | null {
  const { action, step, round, phase, timestamp, usage, decisionMs } = frame;
  if (!action) return null;
  const base = { step, round: action.decisionRound ?? round, phase: action.decisionPhase ?? phase,
    kind: action.decisionKind, at: timestamp, decisionMs, inputTokens: usage.step.inputTokens, outputTokens: usage.step.outputTokens };
  if (action.mode === "direct") return { ...base, intents: action.intents.map(intentView) };
  const plan = action.plan;
  return { ...base, intents: action.intents?.map(intentView) ?? [], plan: plan
    ? [`购买 ${plan.buy}`, `保留 ${plan.keep}`, `出售 ${plan.sell}`, `羁绊 ${plan.bonds}`, `布阵 ${plan.placements}`,
      ...(plan.hasEconomy ? ["经济策略"] : []), ...(plan.hasItems ? ["道具策略"] : []),
      ...(plan.choice && !action.intents?.length ? [`选择 ${plan.choice}`] : [])].join(" · ")
    : "沿用现有计划" };
}

export function toSpectatorFrameViews(frames: SpectatorFrame[], catalog: SpectatorCatalog | null,
  layouts: ReadonlyMap<string | null, SpectatorBoardLayout>, previousBattle?: SpectatorBattle | null): SpectatorFrameView[] {
  const index = <T extends { id: string }>(rows?: T[]) => new Map(rows?.map(row => [row.id, row]));
  const operators = index(catalog?.operators);
  const items = index(catalog?.items);
  const summons = index(catalog?.summons);
  const enemies = index(catalog?.enemies);
  const bosses = index(catalog?.bosses);
  const bonds = index(catalog?.bonds);
  const nameOf = (id: string, kind: string) =>
    (kind === "item" ? items : kind === "token" ? summons : operators).get(id)?.name ?? id;
  const piece = (p: SpectatorPiece): PieceView => ({
    uid: String(p.uid), id: p.defId, name: nameOf(p.defId, p.kind), kind: p.kind,
    tier: p.tier, elite: p.elite, count: p.count, ownerUid: p.ownerUid == null ? null : String(p.ownerUid),
    items: p.equips.map(item => ({ uid: String(item.uid), id: item.id, name: nameOf(item.id, "item") })),
  });
  const battle = (report?: SpectatorBattle | null): BattleReportView | null => report ? ({
    ...report, leaks: report.leaks.map(leak => ({ ...leak, name: enemies.get(leak.enemyKey)?.name ?? leak.enemyKey })),
    units: report.units.map(unit => ({ ...unit, uid: unit.uid == null ? null : String(unit.uid), name: nameOf(unit.id, unit.kind) })),
  }) : null;

  let lastBattle = battle(previousBattle);
  return frames.map(frame => {
    if (frame.lastBattle) lastBattle = battle(frame.lastBattle);
    const layout = layouts.get(frame.stageId);
    const boss = frame.boss;
    return {
      step: frame.step, round: frame.round, phase: frame.phase, at: frame.timestamp, lp: frame.lp,
      maxLp: frame.maxLp, funds: frame.gold, deployCount: frame.deployCount, deployCap: frame.deployCap,
      geometry: layout && geometry(layout, frame.deployField, frame.deployOverrides),
      boss: boss.bossId ? { name: bosses.get(boss.bossId)?.name ?? boss.bossId,
        hpRatio: boss.bossHp != null && boss.bossPoolMax ? boss.bossHp / boss.bossPoolMax : null, damageShare: boss.bossDamageShare } : null,
      units: frame.board.flatMap((unit): BoardUnitView[] => unit.kind === "item" ? [] : [
        { ...piece(unit), kind: unit.kind, row: unit.row, col: unit.col, dir: unit.dir ?? "RIGHT" },
      ]),
      hand: frame.hand.map(p => p && piece(p)), temp: frame.temp.map(p => p && piece(p)),
      shop: { level: frame.shopLevel, maxLevel: frame.shopMaxLevel, refreshPrice: frame.refreshPrice,
        upgradePrice: frame.upgradePrice, frozen: frame.shopFrozen, slots: frame.shopSlots.map((slot, index) => slot && {
          ...slot, index, name: nameOf(slot.id, slot.kind),
          tier: slot.kind === "chess" ? operators.get(slot.id)?.tier : null,
          elite: slot.kind === "chess" && operators.get(slot.id)?.elite,
        }) },
      bonds: frame.bonds.map(bond => ({ id: bond.id, name: bonds.get(bond.id)?.name ?? bond.id,
        count: bond.count, thresholds: bonds.get(bond.id)?.thresholds ?? [], off: bond.off, active: bond.active, tier: bond.tier })),
      lastBattle, action: actionView(frame),
      ...(frame.result && { outcome: terminalOutcome({ status: "finished", victory: frame.result.metrics.victory,
        endReason: frame.result.summary.reason }) }),
    };
  });
}
