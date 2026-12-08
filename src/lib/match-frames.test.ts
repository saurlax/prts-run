import assert from "node:assert/strict";
import test from "node:test";

import type { EvalReply } from "./eval-engine";
import { extractSpectatorFrame, frameRecord, settleSpectatorFrame, summarizeAction } from "./match-frames";

const timestamp = new Date("2026-12-07T08:00:00Z");
const operator = {
  uid: 41, id: "chess_char_1_01_a", kind: "chess", golden: true, tier: 3, count: 1, ownerUid: null,
  items: [{ uid: 70, id: "chess_item_1_01_e_a", progress: { hiddenPool: 42 } }],
} as const;
const piece = { ...operator, items: [...operator.items] };
const observation = {
  context: { round: 14, phase: "PREP", kind: "prep", deadline: 1234 },
  public: {
    stageId: "act3autochess_m01", bossRound: 14, hiddenRound: 15, bossId: "boss_1", hiddenBossId: "boss_2",
    bossPairs: [["seat_1", "seat_0"]], bossHp: { hp: 90, max: 120 }, seed: 8675309,
  },
  private: {
    playerId: "seat_0", lp: 18, funds: 8, bandId: "band_amedic",
    deployCap: 5, deployCount: 1,
    board: [{ ...piece, row: 9, col: 4, dir: "UP" as const }],
    hand: [null, piece], temp: [null, { ...piece, uid: 42, kind: "token" as const, ownerUid: 41, count: 2, items: [] }],
    bonds: [{ bondId: "yanShip", count: 3, active: true, tier: 2, layers: 6, tempLayers: 1 }],
    shop: { level: 4, maxLevel: 6, upgradePrice: 8, refreshPrice: 0, frozen: true, freeRefreshes: 1,
      slots: [null, { kind: "chess" as const, id: piece.id, price: 3, sold: true, frozen: true }] },
    stats: { leaks: 3 }, rngShop: { nextSeed: 8675309 },
  },
};
const report = {
  round: 13, lp: 18, lpLoss: 2, killed: 9, total: 11,
  leaks: [{ enemyKey: "enemy_1000_gopro_2", count: 2, counted: 2, gates: ["9,10"], seed: 8675309 }],
  units: [{ uid: 41, id: piece.id, kind: "chess", dmg: 1100, kills: 9, taken: 130, heal: 200 }],
};

test("projects seat zero's deployed pieces, economy, bonds and report without a digest", () => {
  const reply: EvalReply = {
    v: "sp-ai/1", id: "a-private-decision-id", done: false, usage: { inputTokens: 80, outputTokens: 20, cachedTokens: 30 },
    intents: ["a3", { t: "g.move", uid: 41, dir: "UP", to: { area: "board", row: 9, col: 4, seed: 8675309 },
      credential: "private-note-marker" }, { t: "g.ready", ready: true, uid: 8675309 }],
  };
  const frame = extractSpectatorFrame(observation, {
    step: 12, timestamp, decisionMs: 270, totals: { inputTokens: 300, outputTokens: 80, cachedTokens: 100 }, reply,
  }, { maxLp: 25, deployField: "bossR", lastBattle: report, bossDamage: 30 });

  assert.deepEqual(frame.board, [{ uid: 41, defId: piece.id, kind: "chess", elite: true, tier: 3, count: 1,
    ownerUid: null, equips: [{ uid: 70, id: "chess_item_1_01_e_a" }], isSummon: false, row: 9, col: 4, dir: "UP" }]);
  assert.equal(frame.hand[0], null);
  assert.equal(frame.hand[1]?.uid, 41);
  assert.equal(frame.temp[1]?.isSummon, true);
  assert.equal(frame.temp[1]?.ownerUid, 41);
  assert.equal(frame.shopSlots[1]?.sold, true);
  assert.deepEqual([frame.lp, frame.maxLp, frame.gold, frame.shopLevel, frame.upgradePrice, frame.shopFrozen, frame.freeRefreshes],
    [18, 25, 8, 4, 8, true, 1]);
  assert.deepEqual(frame.bonds, [{ id: "yanShip", count: 3, active: true, tier: 2, layers: 6, tempLayers: 1 }]);
  assert.deepEqual([frame.stageId, frame.deployField, frame.isBossRound], ["act3autochess_m01", "bossR", true]);
  assert.deepEqual(frame.boss, { bossId: "boss_1", bossHp: 90, bossDamage: 30, bossPoolMax: 120, bossDamageShare: 0.25 });
  assert.deepEqual(frame.lastBattle?.leaks, [{ enemyKey: "enemy_1000_gopro_2", count: 2, counted: 2, gates: ["9,10"] }]);
  assert.deepEqual(frame.lastBattle?.units, report.units);
  assert.deepEqual([frame.lastBattle?.lpLoss, frame.lastBattle?.killed], [2, 9]);
  assert.deepEqual(frame.usage, {
    step: { inputTokens: 80, outputTokens: 20, cachedTokens: 30 },
    total: { inputTokens: 300, outputTokens: 80, cachedTokens: 100 },
  });
  assert.deepEqual(frame.action, { mode: "direct", done: false, intents: [
    { type: "shortcut", id: "a3" }, { type: "g.move", uid: 41, dir: "UP", to: { area: "board", row: 9, col: 4 } },
    { type: "g.ready" },
  ] });
  assert.equal(frameRecord("match-id", frame).byteSize, Buffer.byteLength(JSON.stringify(frame)));
  assert.doesNotMatch(JSON.stringify(frame), /seed|rngShop|hiddenPool|8675309|a-private-decision-id|private-note-marker/i);
});

test("summarizes a plan without storing free text or arbitrary preference IDs", () => {
  const action = summarizeAction({
    v: "sp-ai/1", id: "decision", plan: { choice: "a3", buy: ["private-id"], economy: { why: "private-reason" } },
    note: "private-note",
  });
  assert.deepEqual(action, { mode: "plan", done: true, noteProvided: true,
    plan: { buy: 1, keep: 0, sell: 0, bonds: 0, placements: 0, hasEconomy: true, hasItems: false, choice: "a3" } });
});

test("settlement and timeout carry terminal metrics and keep previous decisions distinct", () => {
  const frame = extractSpectatorFrame(observation, { step: 2, timestamp });
  const metrics = { victory: false, finalLP: 0, bossDamage: 25, bossPoolMax: 120, bossDamageShare: 25 / 120,
    roundsPassed: 13, leaksTotal: 9, hiddenReached: false, hiddenCleared: false, endReason: "defeat", externalFallbacks: 0 };
  const terminal = settleSpectatorFrame(frame, { step: 3, timestamp }, {
    summary: { round: 14, reason: "defeat", victory: false, stageId: frame.stageId, durationMs: 4814, seed: 8675309 },
    metrics,
  });
  assert.equal(terminal.phase, "RESULT");
  assert.equal(terminal.kind, "result");
  assert.equal(terminal.lp, 0);
  assert.equal(terminal.result?.metrics.leaksTotal, 9);
  assert.equal(terminal.result?.summary.durationMs, 4814);
  assert.doesNotMatch(JSON.stringify(terminal), /seed|externalFallbacks/i);

  const timeout = settleSpectatorFrame(frame, { step: 3, timestamp }, { timeout: true, leaksTotal: 3 });
  assert.deepEqual([timeout.step, timeout.phase, timeout.decisionMs, timeout.action], [3, "RESULT", null, null]);
  assert.equal(timeout.result?.summary.reason, "timeout");
  assert.equal(timeout.result?.metrics.finalLP, frame.lp);
  assert.equal(timeout.result?.metrics.leaksTotal, 3);
});
