import assert from "node:assert/strict";
import test from "node:test";

import { bondIsActive } from "../components/spectator/format";
import type { SpectatorBattle, SpectatorFrame, SpectatorPiece } from "./match-frames";
import type { SpectatorAgentDetail, SpectatorMatchDetail, SpectatorRunDetail } from "./spectator";
import type { SpectatorBoardLayout, SpectatorCatalog } from "./spectator-catalog";
import { toAgentDetailView, toMatchMetaView, toRunDetailView, toSpectatorFrameViews } from "./spectator-view";

const date = new Date("2026-12-07T08:00:00Z");
const agent = { id: "agent", name: "Agent", slug: "agent", category: "algorithm", isPublic: true, archivedAt: null };
const suite = { id: "suite", name: "评测套件", difficulty: "NORMAL", gameMode: "solo",
  gameVersion: "act3autochess@V3_1_1", protocolMode: "direct", isRanked: true };
const run: SpectatorRunDetail["run"] = {
  id: "run", agentId: agent.id, suiteId: suite.id, status: "running", agentVersionTag: "v2",
  verificationTier: "api_self_reported", totalMatches: 3, completedMatches: 1, winCount: 1, winRate: 1,
  avgRoundsPassed: 2, avgBossDamageShare: 1, avgFinalLp: 10, avgLeaks: 2, avgDecisionMs: 350,
  hiddenClearedCount: 0, totalInputTokens: 1300, totalOutputTokens: 50, compositeScore: null,
  startedAt: date, completedAt: null, canSpectate: true, spectateReason: null, agent, suite,
};

const otherSuite = { ...suite, id: "suite / archive", name: "历史套件" };
const sandboxRun = { ...run, id: "sandbox", verificationTier: "sandbox_verified" as const, compositeScore: 80 };
const overview: SpectatorAgentDetail = {
  agent: { ...agent, description: "Profile", language: "TypeScript", modelName: null, repoUrl: null, createdAt: date, owner: "author" },
  isOwner: false,
  standings: [{ id: "standing", suiteId: suite.id, suite, bestRunId: sandboxRun.id, verificationTier: "sandbox_verified",
    compositeScore: 80, winRate: 1, avgBossDamageShare: 1, avgRoundsPassed: 2, avgDecisionMs: 350, updatedAt: date }],
  liveRuns: [run, sandboxRun], runs: [sandboxRun],
  practices: [{ id: "practice", status: "timeout", victory: false, endReason: "timeout", roundsPassed: 2,
    difficulty: suite.difficulty, gameMode: suite.gameMode, startedAt: date }],
  availableSuites: [suite, otherSuite], selectedSuiteId: undefined, limit: 20, offset: 0, totalRuns: 41, hasMore: true,
};

test("maps public agent history and sandbox aggregates while suppressing non-owner practices", () => {
  const view = toAgentDetailView(overview, { page: 1, availableSuites: overview.availableSuites });
  assert.equal(view.agent.isPublic, true);
  assert.equal(view.agent.owner, "author");
  assert.equal(view.agent.createdAt, date.toISOString());
  assert.equal(view.standings[0].updatedAt, date.toISOString());
  assert.equal(view.standings[0].bestRunId, sandboxRun.id);
  assert.deepEqual(view.liveRuns.map(item => item.canSpectate), [true, false]);
  assert.equal(view.runs[0].canSpectate, false);
  assert.equal(view.runs[0].compositeScore, 80);
  assert.deepEqual(view.practices, []);

  const owner = toAgentDetailView({ ...overview, isOwner: true,
    agent: { ...overview.agent, isPublic: false, archivedAt: date } }, { page: 1, availableSuites: overview.availableSuites });
  assert.equal(owner.agent.isPublic, false);
  assert.equal(owner.agent.archivedAt, date.toISOString());
  assert.deepEqual(owner.practices?.map(item => [item.id, item.status, item.startedAt]), [["practice", "TIMEOUT", date.toISOString()]]);
});

test("agent projection removes historical repository URLs with embedded credentials", () => {
  const options = { page: 1, availableSuites: overview.availableSuites };
  for (const repoUrl of ["https://user:pass@example.com/repo", "https://user@example.com/repo", "https://:pass@example.com/repo"]) {
    const view = toAgentDetailView({ ...overview, agent: { ...overview.agent, repoUrl } }, options);
    assert.equal(view.agent.repoUrl, null);
    assert.ok(!JSON.stringify(view).includes("example.com"));
  }
  const repoUrl = "https://example.com/repo";
  assert.equal(toAgentDetailView({ ...overview, agent: { ...overview.agent, repoUrl } }, options).agent.repoUrl, repoUrl);
});

test("agent filters reset pagination and pagination preserves filters and omits page one", () => {
  const opts = { page: 2, suiteId: otherSuite.id, status: "completed" as const, availableSuites: overview.availableSuites };
  const base = "/agents/agent";
  const query = "?suite=suite+%2F+archive";
  const view = toAgentDetailView(overview, opts);
  assert.equal(view.suiteFilter?.[0].href, `${base}?status=completed`);
  assert.equal(view.suiteFilter?.[1].href, `${base}?suite=suite&status=completed`);
  assert.equal(view.suiteFilter?.find(filter => filter.current)?.href, `${base}${query}&status=completed`);
  assert.equal(view.statusFilter?.[0].href, `${base}${query}`);
  assert.equal(view.statusFilter?.find(filter => filter.current)?.href, `${base}${query}&status=completed`);
  assert.deepEqual(view.pagination, { page: 2, totalRuns: 41, hasMore: true,
    prevHref: `${base}${query}&status=completed`, nextHref: `${base}${query}&status=completed&page=3` });

  const emptyPage = toAgentDetailView({ ...overview, runs: [], hasMore: false }, { ...opts, page: 4 });
  assert.equal(emptyPage.pagination?.prevHref, `${base}${query}&status=completed&page=3`);
  assert.equal(emptyPage.pagination?.nextHref, null);
  const farPage = toAgentDetailView({ ...overview, runs: [], totalRuns: 21, hasMore: false }, { ...opts, page: 1_000_000 });
  assert.equal(farPage.pagination?.prevHref, `${base}${query}&status=completed&page=2`);
  const noRuns = toAgentDetailView({ ...overview, runs: [], totalRuns: 0, hasMore: false }, { ...opts, page: 1_000_000 });
  assert.equal(noRuns.pagination?.prevHref, `${base}${query}&status=completed`);
  const defaults = toAgentDetailView(overview, { page: 1, availableSuites: [] });
  assert.equal(defaults.suiteFilter?.[0].href, base);
  assert.equal(defaults.statusFilter?.[0].href, base);
  assert.equal(defaults.pagination?.nextHref, `${base}?page=2`);
});

const detail: SpectatorMatchDetail = {
  match: { id: "match-0", kind: "ranked", agentId: agent.id, evalRunId: "run", runMatchIndex: 0,
    gameVersion: suite.gameVersion, gameMode: "solo", difficulty: "NORMAL", protocolMode: "direct",
    status: "finished", victory: true, endReason: "victory", currentStep: 2, currentRound: 2, currentPhase: "RESULT",
    startedAt: date, finishedAt: date, expiresAt: null, roundsPassed: 2, finalLp: 10, bossDamage: 400,
    bossPoolMax: 400, bossDamageShare: 1, leaksTotal: 2, hiddenReached: false, hiddenCleared: false, totalCalls: 2,
    totalDecisionMs: 700, inputTokens: 1300, outputTokens: 50, seed: 2468 },
  run: { id: "run", suiteId: suite.id, verificationTier: "api_self_reported", status: "completed", totalMatches: 3, completedMatches: 1 },
  agent, suite, canSpectate: true, spectateReason: null, frameCount: 3, latestStep: 2, hasFrames: true,
  catalog: null, boardLayout: null,
};

test("maps match authorization and exposes seed only for authorized practice", () => {
  assert.equal(toMatchMetaView(detail).access, "REPLAY");
  assert.equal(toMatchMetaView(detail).outcome, "WIN");
  assert.equal(Object.hasOwn(toMatchMetaView(detail), "seed"), false);
  const practice = { ...detail, run: null, match: { ...detail.match, kind: "practice", status: "active" } };
  assert.equal(toMatchMetaView(practice).access, "LIVE");
  assert.equal(toMatchMetaView(practice).seed, 2468);

  const locked = toMatchMetaView({ ...detail, canSpectate: false, spectateReason: "sandbox_verified",
    run: { ...detail.run!, verificationTier: "sandbox_verified" } });
  assert.equal(locked.access, "SANDBOX_LOCKED");
  assert.equal(locked.frameCount, 0);
  assert.equal(locked.summary.finalLp, 10);
  assert.equal(Object.hasOwn(locked, "seed"), false);

  const legacy = { ...detail, frameCount: 0, hasFrames: false, latestStep: 0 };
  assert.equal(toMatchMetaView(legacy).access, "LEGACY_NO_FRAMES");
  assert.equal(toMatchMetaView({ ...legacy, match: { ...legacy.match, status: "active" } }).access, "LIVE");
});

test("maps ordered run cells and withholds seed and links from queued or sandbox cells", () => {
  const matches = [
    { ...detail.match, id: "active", runMatchIndex: 2, status: "active" },
    { ...detail.match, id: "finished", runMatchIndex: 0 },
  ];
  const view = toRunDetailView({ run, matches });
  assert.deepEqual(view.matches.map(match => match.status), ["WIN", "QUEUED", "LIVE"]);
  assert.deepEqual(view.matches.map(match => match.spectatable), [true, false, true]);
  assert.ok(view.matches.every(match => !Object.hasOwn(match, "seed")));
  const sandbox = toRunDetailView({ run: { ...run, verificationTier: "sandbox_verified" }, matches });
  assert.ok(sandbox.matches.every(match => !match.spectatable));
});

const catalog: SpectatorCatalog = {
  operators: [{ id: "operator", name: "干员", profession: "guard", tier: 3, elite: false }],
  summons: [{ id: "summon", name: "召唤物" }], items: [{ id: "item", name: "装备" }],
  enemies: [{ id: "enemy", name: "敌人" }], bosses: [{ id: "boss", name: "首领" }],
  bonds: [{ id: "bond", name: "羁绊", thresholds: [2, 3] }],
};
const grass = { terrain: "ground" as const, terrainId: null, groundPassable: true, deployable: "melee" as const };
const layout: SpectatorBoardLayout = {
  stageId: "stage", name: "战场", rowStart: 9, colStart: 3,
  fields: { normal: [[grass]], bossL: [[grass]], bossR: [[{ ...grass, terrain: "high", deployable: "ranged" }]] },
};
const battle: SpectatorBattle = {
  round: 1, lp: 10, lpLoss: 2, killed: 6, total: 8,
  leaks: [{ enemyKey: "enemy", count: 2, counted: 2, gates: ["A"] }],
  units: [{ uid: 42, id: "operator", kind: "chess", dmg: 1000, kills: 6, taken: 20, heal: 3 }],
};
const piece: SpectatorPiece = { uid: 42, defId: "operator", kind: "chess", tier: 3, elite: true,
  equips: [{ uid: 43, id: "item" }], isSummon: false, count: 1, ownerUid: null };
const usage = { inputTokens: 15, outputTokens: 5, cachedTokens: 0 };

const frame: SpectatorFrame = {
  step: 0, round: 1, phase: "PREP", timestamp: date.toISOString(), kind: "prep", decisionMs: 300,
  usage: { step: usage, total: usage }, stageId: "stage", deployField: "normal", isBossRound: false,
  bandId: null, board: [{ ...piece, row: 9, col: 3 }], hand: [null, piece],
  temp: [{ ...piece, uid: 44, kind: "token", defId: "summon", ownerUid: 42, equips: [] }, null],
  deployCap: 5, deployCount: 1, lp: 10, maxLp: 15, gold: 3,
  shopLevel: 2, shopMaxLevel: 6, upgradePrice: 5, refreshPrice: 0, shopFrozen: true, freeRefreshes: 1,
  shopSlots: [{ id: "operator", kind: "chess", price: 3, sold: false, frozen: true }],
  bonds: [{ id: "bond", count: 2, active: true, tier: 1, layers: 0, tempLayers: 0, off: true }],
  boss: { bossId: "boss", bossHp: 100, bossDamage: 300, bossPoolMax: 400, bossDamageShare: .75 },
  action: { mode: "direct", done: true, intents: [{ type: "g.move", to: { area: "board", row: 9, col: 3 } }] },
  lastBattle: null, result: null,
};
const layouts = new Map([[layout.stageId, layout]]);

test("resolves names, positions, terrain overrides, action highlights and empty slots on the server", () => {
  const [view] = toSpectatorFrameViews([{ ...frame, isBossRound: true, deployField: "bossR",
    deployOverrides: [{ row: 9, col: 3, deployable: null }] }], catalog, layouts);
  assert.deepEqual(view.geometry?.tiles, [{ row: 9, col: 3, terrain: "high", deploy: null }]);
  assert.equal(view.units[0].name, "干员");
  assert.equal(view.units[0].elite, true);
  assert.equal(view.units[0].dir, "RIGHT");
  assert.equal(view.units[0].items?.[0].name, "装备");
  assert.equal(view.temp[0]?.name, "召唤物");
  assert.equal(view.temp[0]?.ownerUid, "42");
  assert.equal(view.hand[0], null);
  assert.equal(view.temp[1], null);
  assert.equal(view.shop?.slots[0]?.name, "干员");
  assert.deepEqual(view.bonds, [{ id: "bond", name: "羁绊", count: 2, thresholds: [2, 3], off: true, active: true, tier: 1 }]);
  assert.deepEqual(view.action?.intents[0].tiles, [[9, 3]]);
  assert.equal(view.action?.inputTokens, 15);
  assert.equal(view.boss?.name, "首领");
  assert.equal(view.boss?.hpRatio, .25);
});

test("an engine-inactive 独行 stays inactive with two members", () => {
  const [view] = toSpectatorFrameViews([{ ...frame,
    bonds: [{ id: "solo", count: 2, active: false, tier: 0, layers: 0, tempLayers: 0 }],
  }], { ...catalog, bonds: [{ id: "solo", name: "独行", thresholds: [1] }] }, layouts);
  const [bond] = view.bonds;
  assert.equal(bond.tier, 0);
  assert.equal(bond.active, false);
  assert.equal(bondIsActive(bond), false);
  assert.equal(bondIsActive({ ...bond, active: undefined }), true);
});

test("action logs label accepted ready intents with their pre-action context", () => {
  const action = { mode: "direct" as const, done: true, intents: [{ type: "g.ready" }],
    decisionRound: 1, decisionPhase: "PREP", decisionKind: "prep" };
  const [next, final] = toSpectatorFrameViews([
    { ...frame, step: 2, round: 2, phase: "ROUND_START", action },
    { ...frame, step: 3, round: 2, phase: "RESULT", action: { ...action, decisionRound: 2 } },
  ], catalog, layouts);
  assert.deepEqual([next.round, next.phase, next.action?.round, next.action?.phase, next.action?.kind],
    [2, "ROUND_START", 1, "PREP", "prep"]);
  assert.deepEqual([final.phase, final.action?.round, final.action?.phase, final.action?.intents[0].label],
    ["RESULT", 2, "PREP", "准备"]);
});

test("projects the static stage routes for the frame's current field", async () => {
  const { getSpectatorCatalog } = await import("./spectator-catalog");
  const stageId = "act3autochess_m01";
  const { boardLayout, catalog } = await getSpectatorCatalog("act3autochess@V3_1_1", "solo", "NORMAL", stageId);
  const viewLayouts = new Map([[stageId, boardLayout]]);
  for (const deployField of ["normal", "bossL", "bossR"] as const) {
    const [view] = toSpectatorFrameViews([{ ...frame, stageId, deployField }], catalog, viewLayouts);
    const geometry = view.geometry!;
    assert.ok(geometry.routes?.length);
    for (const route of geometry.routes) {
      assert.ok(route.length >= 2);
      assert.ok(route.every(([row, col]) =>
        row >= geometry.rows[0] && row <= geometry.rows[1] && col >= geometry.cols[0] && col <= geometry.cols[1]));
    }
  }
});

test("carries the latest battle through skipped reports, page boundaries and terminal frames", () => {
  const terminal: SpectatorFrame = { ...frame, step: 4, phase: "RESULT", round: 3, action: null,
    result: { summary: { victory: false, round: 3, reason: "timeout", durationMs: null },
      metrics: { victory: false, finalLP: 10, bossDamage: 300, bossPoolMax: 400, bossDamageShare: .75, roundsPassed: 2,
        leaksTotal: 2, hiddenReached: false, hiddenCleared: false, endReason: "timeout" } } };
  const mapped = toSpectatorFrameViews([
    frame, { ...frame, step: 1, lastBattle: battle }, { ...frame, step: 2 },
    { ...frame, step: 3, lastBattle: { ...battle, round: 2, killed: 8 } }, terminal,
  ], catalog, layouts);
  assert.deepEqual(mapped.map(view => view.lastBattle?.round), [undefined, 1, 1, 2, 2]);
  assert.equal(mapped[2].lastBattle?.leaks[0].name, "敌人");
  assert.equal(mapped[2].lastBattle?.units[0].name, "干员");
  assert.deepEqual([mapped[4].phase, mapped[4].outcome, mapped[4].action], ["RESULT", "TIMEOUT", null]);
  assert.equal(toSpectatorFrameViews([terminal], catalog, layouts, battle)[0].lastBattle?.round, 1);
  const meta = toMatchMetaView({ ...detail, match: { ...detail.match, status: "timeout", endReason: "timeout",
    victory: false, finalLp: null, leaksTotal: null } }, terminal);
  assert.deepEqual([meta.outcome, meta.summary.finalLp, meta.summary.leaksTotal], ["TIMEOUT", 10, 2]);
});
