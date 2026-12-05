import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { config } from "dotenv";
import { eq, inArray } from "drizzle-orm";

import { agents, apiTokens, evalRuns, evalSuites, leaderboardEntries, matches, matchReplays, users } from "../src/db/schema";
import { playMatch, type MatchState, type Observation } from "./engine-playback";

config({ path: process.env.PRTS_VERIFY_ENV_FILE ?? "D:/Projects/prts-run/.env.local", quiet: true });

const api = process.env.VERIFY_BASE_URL ?? "http://127.0.0.1:3000";
const engine = process.env.EVAL_ENGINE_URL ?? "http://127.0.0.1:8787";
const engineHeaders: Record<string, string> = process.env.EVAL_ENGINE_SECRET
  ? { Authorization: `Bearer ${process.env.EVAL_ENGINE_SECRET}` } : {};
const modern = "act3autochess@V3_1_1";
const classic = "act2autochess";
const seed = 1234567;
const pin = execFileSync("git", ["-C", "engine/stronghold-protocol", "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const exec = promisify(execFile);

type DigestAction = { id: string; intent: { t: string; slot?: number; uid?: string; to?: { area: string; row: number; col: number } } };
const boardMove = ({ intent }: DigestAction) => intent.t === "g.move" && intent.to?.area === "board";

async function call(base: string, path: string, expected: number, options: { method?: string; body?: unknown; headers?: HeadersInit } = {}) {
  const { method = "GET", body } = options;
  const headers = new Headers(options.headers);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${base}${path}`, { method, headers, redirect: "error", signal: AbortSignal.timeout(35_000),
    body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : undefined;
}

function privateSeedAbsent(response: unknown) {
  assert.doesNotMatch(JSON.stringify(response), /"(?:seed|seeds|summaryJson|engineState)"\s*:/);
}

const internal = (path: string, status: number, method = "GET", body?: unknown) =>
  call(engine, `/internal/${path}`, status, { method, body, headers: engineHeaders });

async function verifyCExample() {
  for (const compiler of ["cc", "gcc", "clang"]) {
    const detected = await exec(compiler, ["--version"]).catch(() => null);
    if (!detected) continue;
    const flags = await exec("pkg-config", ["--cflags", "--libs", "libcurl", "json-c"]).catch(() => null);
    if (!flags) {
      console.log("C example needs pkg-config and the libcurl/json-c development packages. See examples/c-bot/README.md.");
      return;
    }
    const start = performance.now();
    const dir = await mkdtemp(join(tmpdir(), "prts-verify-c-"));
    const binary = join(dir, process.platform === "win32" ? "bot.exe" : "bot");
    try {
      await exec(compiler, ["-std=c11", "-O2", "-Wall", "-Wextra", "-Werror", "examples/c-bot/bot.c",
        ...flags.stdout.trim().split(/\s+/), "-o", binary]);
      console.log(`C example (${compiler}): ${(performance.now() - start).toFixed(0)} ms`);
    } finally {
      await rm(binary, { force: true });
      await rmdir(dir);
    }
    return;
  }
  console.log("C example needs a C compiler. See examples/c-bot/README.md.");
}

async function verifyService() {
  const now = performance.now();
  const health = () => call(engine, "/healthz", 200);
  const initial = await health();
  assert.equal(initial.engineCommit, pin);
  assert.ok(Number.isInteger(initial.activeSessions));
  if (process.env.EVAL_ENGINE_SECRET) await call(engine, "/internal/versions", 401);
  const { versions } = await internal("versions", 200);
  assert.ok(versions.some(({ id }: { id: string }) => id === modern));
  assert.ok(versions.some(({ id }: { id: string }) => id === classic));
  const [a, b] = await Promise.all([modern, classic].map(version => internal(`versions/${encodeURIComponent(version)}/knowledge`, 200)));
  assert.equal(a.gameVersion, modern);
  assert.equal(a.schema, "sp-knowledge/1");
  assert.equal(b.schema, "sp-knowledge/1");
  assert.notEqual(a.version, b.version);
  const { workers } = await health();
  assert.notEqual(workers.find(({ gameVersion }: { gameVersion: string }) => gameVersion === modern).pid,
    workers.find(({ gameVersion }: { gameVersion: string }) => gameVersion === classic).pid);

  await internal("sessions", 400, "POST", { gameVersion: classic, seed, stepTimeoutMs: 10.5 });
  const noDigest = await internal("sessions", 201, "POST", { gameVersion: classic, seed, includeDigest: false });
  try {
    assert.ok((await health()).activeSessions >= 1);
    assert.equal(noDigest.knowledgeVersion, b.version);
    assert.equal(noDigest.observation.v, "sp-ai/1");
    assert.equal(noDigest.observation.digest, undefined);
    assert.equal(noDigest.observation.context.stepTimeoutMs, 30_000);
    assert.ok(noDigest.observation.context.deadline > Date.now());
    privateSeedAbsent(noDigest.observation);
    const path = `sessions/${noDigest.sessionId}/act`;
    const reply = { v: "sp-ai/1", id: noDigest.observation.id, intents: [{ t: "g.band", bandId: b.bands[0].id }], done: true };
    const step = await internal(path, 200, "POST", reply);
    assert.equal(step.observation.digest, undefined);
    assert.equal(step.observation.context.stepTimeoutMs, 30_000);
    assert.ok(step.observation.context.deadline > Date.now());
    assert.deepEqual(await internal(path, 200, "POST", reply), step, "Retry should return the same transition");
  } finally {
    await internal(`sessions/${noDigest.sessionId}`, 204, "DELETE");
  }
  await internal(`sessions/${noDigest.sessionId}/act`, 410, "POST", {});
  await verifyDigestModes();
  console.log(`Engine health, version isolation, knowledge, deadlines, digest modes, rollbacks and retries: ${(performance.now() - now).toFixed(0)} ms`);
}

async function verifyDigestModes() {
  const settings = { gameVersion: modern, seed, difficulty: "ABYSS" };
  const sessions: string[] = [];
  const open = async (options = {}) => {
    const session = await internal("sessions", 201, "POST", { ...settings, ...options });
    sessions.push(session.sessionId);
    return session;
  };
  const act = (sessionId: string, id: string, intents: unknown[], done: boolean, status = 200) =>
    internal(`sessions/${sessionId}/act`, status, "POST", { v: "sp-ai/1", id, intents, done });
  for (const options of [
    { digestMode: "none", includeDigest: true }, { digestMode: "compact", includeDigest: false },
    { digestMode: "full", includeDigest: false }, { digestMode: null }, { includeDigest: "true" },
  ]) {
    assert.equal((await internal("sessions", 400, "POST", { ...settings, ...options })).error.code, "invalid_input");
  }
  try {
    const compact = await open();
    const full = await open({ includeDigest: true });
    assert.equal((await open({ digestMode: "none", includeDigest: false })).observation.digest, undefined);
    assert.equal(compact.observation.digest.deployTargets, undefined);
    const enterPrepAndBuy = async ({ sessionId, observation }: typeof compact) => {
      const { observation: prep } = await act(sessionId, observation.id, [observation.digest.actions[0].id], true);
      assert.equal(prep.context.kind, "prep");
      const buy = prep.digest.actions.find(({ intent }: DigestAction) => intent.t === "g.buy");
      const { observation: bought } = await act(sessionId, prep.id, [buy.id], false);
      return { prep, bought };
    };
    const { prep, bought } = await enterPrepAndBuy(compact);
    const { bought: boughtFull } = await enterPrepAndBuy(full);
    assert.deepEqual(prep.digest.deployTargets, []);
    assert.match(bought.digest.actionScope, /Compact shortcuts.*deployTargets/);
    assert.equal(boughtFull.digest.deployTargets, undefined);
    const actions: DigestAction[] = bought.digest.actions;
    const fullActions: DigestAction[] = boughtFull.digest.actions;
    const moves = fullActions.filter(boardMove);
    assert.ok(moves.length);
    assert.ok(!actions.some(boardMove));
    assert.deepEqual(actions, fullActions.filter(action => !boardMove(action))
      .map((action, index) => ({ ...action, id: `a${index + 1}` })));
    const targets: { uid: string; tiles: [number, number][] }[] = bought.digest.deployTargets;
    assert.ok(targets.length);
    assert.deepEqual(targets.map(target => target.uid), [...new Set(moves.map(({ intent }) => intent.uid))]);
    for (const { uid, tiles } of targets) {
      assert.deepEqual(tiles.map(tile => tile.join(",")), [...new Set(moves
        .filter(({ intent }) => intent.uid === uid).map(({ intent }) => `${intent.to!.row},${intent.to!.col}`))]);
    }
    const ready = actions.find(({ intent }) => intent.t === "g.ready")!;
    const upstreamReady = fullActions.find(({ intent }) => intent.t === "g.ready")!;
    assert.ok(!actions.some(({ id }) => id === upstreamReady.id));
    assert.equal((await act(compact.sessionId, bought.id, [upstreamReady.id], true, 422)).error.code, "invalid_action");
    const refresh = actions.find(({ intent }) => intent.t === "g.refresh")!;
    const buy = actions.find(({ intent }) => intent.t === "g.buy" && intent.slot === 2)!;
    const rejected = await act(compact.sessionId, bought.id, [refresh.id, buy.id], false, 422);
    assert.equal(rejected.error.code, "invalid_action");
    assert.deepEqual(rejected.error.details.intents, [{ index: 1, code: "STALE_ACTION" }]);
    const [{ uid, tiles: [[row, col]] }] = targets;
    const deploy = { t: "g.move", uid, to: { area: "board", row, col }, dir: "RIGHT" };
    const intents = [deploy, ready.id];
    const applied = await act(compact.sessionId, bought.id, intents, true);
    const appliedFull = await act(full.sessionId, boughtFull.id, [deploy, upstreamReady.id], true);
    assert.deepEqual(applied.observation.private, appliedFull.observation.private);
    assert.ok(applied.observation.private.board.some((piece: { uid: string }) => piece.uid === uid));
    assert.deepEqual(await act(compact.sessionId, bought.id, intents, true), applied);

    const plan = await open({ protocolMode: "plan" });
    const band = plan.observation.digest.actions[0];
    const reply = { v: "sp-ai/1", id: plan.observation.id, plan: { choice: band.id } };
    const planned = await internal(`sessions/${plan.sessionId}/act`, 200, "POST", reply);
    assert.equal(planned.observation.context.kind, "prep");
    assert.equal(planned.observation.digest.band.id, band.intent.bandId);
    assert.deepEqual(await internal(`sessions/${plan.sessionId}/act`, 200, "POST", reply), planned);
  } finally {
    await Promise.all(sessions.map(id => internal(`sessions/${id}`, 204, "DELETE")));
  }
}

async function main() {
  const begin = performance.now();
  await verifyService();
  const { db, getPool } = await import("../src/db");
  const { generateApiToken } = await import("../src/lib/api-tokens");
  const userId = randomUUID();
  const fixture = `engine-e2e-${userId}`;
  const token = generateApiToken();
  const headers = { Authorization: `Bearer ${token.plaintext}` };
  const authed = (path: string, status: number, method = "GET", body?: unknown) =>
    call(api, `/api/v1${path}`, status, { method, body, headers });
  const sessions = new Set<string>();
  try {
    const [agent] = await db.transaction(async tx => {
      await tx.insert(users).values({ id: userId, name: "Engine E2E", email: `${fixture}@example.com` });
      const rows = await tx.insert(agents).values({ userId, name: "Engine E2E", slug: fixture, category: "algorithm" }).returning();
      await tx.insert(apiTokens).values({ userId, agentId: rows[0].id, name: "Engine E2E", keyHash: token.keyHash, keyPrefix: token.keyPrefix });
      await tx.insert(evalSuites).values({ id: fixture, name: "Engine E2E", gameVersion: modern, gameMode: "solo",
        difficulty: "ABYSS", seeds: [seed], stepTimeoutMs: 120_000 });
      return rows;
    });
    const start = performance.now();
    const first = await authed("/eval-runs", 201, "POST", { suiteId: fixture });
    const matchId: string = first.match.id;
    sessions.add(matchId);
    const matchPath = `/matches/${matchId}`;
    const runPath = `/eval-runs/${first.run.id}`;
    const knowledgePath = `/versions/${encodeURIComponent(modern)}/knowledge?difficulty=ABYSS`;
    await call(api, `/api/v1${knowledgePath}`, 401);
    const knowledge = await authed(knowledgePath, 200);
    assert.equal(knowledge.version, first.observation.knowledgeVersion);
    privateSeedAbsent(first);
    await call(api, `/api/v1${matchPath}/replay`, 404);
    assert.equal((await authed(`${runPath}/next`, 200, "POST")).observation.id, first.observation.id);

    const invalid = await authed(`${matchPath}/act`, 422, "POST", {
      v: "sp-ai/1", id: first.observation.id, intents: [], done: true,
    });
    assert.equal(invalid.error.code, "invalid_action");
    const badBatch = await authed(`${matchPath}/act`, 422, "POST", {
      v: "sp-ai/1", id: first.observation.id, intents: [first.observation.digest.actions[0].id,
        { t: "g.band", bandId: "invalid-band" }], done: true,
    });
    assert.ok(badBatch.error.details.intents.length);
    const unchanged = await authed(matchPath, 200);
    assert.deepEqual(unchanged.observation, first.observation);
    assert.equal(unchanged.match.currentStep, 0);

    const finished = await playMatch(first, async reply => {
      const state: MatchState = await authed(`${matchPath}/act`, 200, "POST", reply);
      privateSeedAbsent(state);
      return state;
    });
    assert.ok(finished.match.totalDecisionMs > 0);
    assert.ok(finished.metrics?.endReason);
    const [stored] = await db.select().from(matchReplays).where(eq(matchReplays.matchId, matchId));
    assert.equal(stored.engineCommit, pin);
    assert.equal(stored.protocolVersion, "sp-ai/1");
    assert.equal(stored.journalJson.seed, seed);
    assert.equal(stored.journalJson.digestMode, "compact");
    assert.equal(stored.journalJson.includeDigest, true);
    const journal = stored.journalJson.actions as { id: string }[];
    assert.equal(journal.length, finished.match.currentStep);
    const replayPath = `${matchPath}/replay`;
    const publicReplay = await call(api, `/api/v1${replayPath}`, 200);
    privateSeedAbsent(publicReplay);
    assert.deepEqual(publicReplay, await authed(replayPath, 200));
    await db.update(agents).set({ isPublic: false }).where(eq(agents.id, agent.id));
    await call(api, `/api/v1${replayPath}`, 404);
    assert.equal((await authed(replayPath, 200)).engineCommit, pin);
    await db.update(agents).set({ isPublic: true }).where(eq(agents.id, agent.id));
    const { run, match } = await authed(`${runPath}/next`, 200, "POST");
    assert.equal(match, null);
    assert.equal(run.status, "completed");
    assert.equal(run.completedMatches, 1);
    assert.equal(run.totalInputTokens, finished.match.inputTokens);
    const [entry] = await db.select().from(leaderboardEntries).where(eq(leaderboardEntries.suiteId, fixture));
    assert.equal(entry.bestRunId, run.id);
    assert.equal(entry.agentId, agent.id);
    assert.equal((await call(api, `/api/v1/leaderboard?suiteId=${fixture}`, 200)).entries[0].bestRunId, run.id);
    console.log(`Ranked API, rollback, database settlement, replay ACL, leaderboard (${journal.length} decisions): ${(performance.now() - start).toFixed(0)} ms`);

    const replayStart = performance.now();
    const repeated = await internal("sessions", 201, "POST", {
      gameVersion: modern, difficulty: "ABYSS", seed, stepTimeoutMs: 120_000, digestMode: "full",
    });
    sessions.add(repeated.sessionId);
    let step = repeated;
    for (const action of journal) {
      const observation: Observation = step.observation;
      assert.equal(observation.id, action.id);
      step = await internal(`sessions/${repeated.sessionId}/act`, 200, "POST", action);
    }
    assert.equal(step.done, true);
    assert.deepEqual(step.replay, { ...stored.journalJson, digestMode: "full" });
    console.log(`Deterministic replay: ${(performance.now() - replayStart).toFixed(0)} ms`);

    const exampleStart = performance.now();
    const python = process.env.PRTS_VERIFY_PYTHON ?? (process.platform === "win32" ? "py" : "python3");
    const { stdout } = await exec(python, ["examples/python-bot/bot.py"], {
      env: { ...process.env, PRTS_API_URL: api, PRTS_API_KEY: token.plaintext }, timeout: 300_000,
    });
    const example = JSON.parse(stdout);
    sessions.add(example.matchId);
    assert.equal(example.status, "finished");
    assert.equal(example.metrics.externalFallbacks, 0);
    const [practiceMatch] = await db.select({ summary: matches.summaryJson }).from(matches).where(eq(matches.id, example.matchId));
    const summary = practiceMatch.summary?.summary as { players: { seat: number; stats: { itemsEquipped: number } }[] };
    assert.ok(summary.players.some(({ seat, stats }) => seat === 0 && stats.itemsEquipped > 0), "Expected the Python bot to equip an item");
    const practicePath = `/matches/${example.matchId}/replay`;
    await call(api, `/api/v1${practicePath}`, 404);
    const practice = await authed(practicePath, 200);
    assert.equal(practice.journal.seed, seed);
    assert.equal(practice.journal.digestMode, "compact");
    assert.ok(practice.journal.actions.some((action: { done: boolean; intents: unknown[] }) =>
      !action.done && action.intents.length > 1), "Expected a batch that keeps prep open");
    assert.ok(practice.journal.actions.some((action: { done: boolean; intents: (string | { t: string })[] }) =>
      action.done && action.intents.some(intent => typeof intent !== "string" && intent.t === "g.move") &&
      action.intents.some(intent => typeof intent === "string")), "Expected raw deployments mixed with shortcuts");
    console.log(`Python example (${practice.journal.actions.length} decisions): ${(performance.now() - exampleStart).toFixed(0)} ms`);
  } finally {
    try {
      const records = await db.select({ id: matches.id }).from(matches).where(eq(matches.userId, userId));
      for (const { id } of records) sessions.add(id);
      try {
        await Promise.all([...sessions].map(id => internal(`sessions/${id}`, 204, "DELETE")));
      } finally {
        await db.transaction(async tx => {
          await tx.delete(users).where(eq(users.id, userId));
          await tx.delete(evalSuites).where(eq(evalSuites.id, fixture));
        });
      }
      assert.equal((await db.select().from(users).where(eq(users.id, userId))).length, 0);
      assert.equal((await db.select().from(evalRuns).where(eq(evalRuns.suiteId, fixture))).length, 0);
      assert.equal((await db.select().from(leaderboardEntries).where(eq(leaderboardEntries.suiteId, fixture))).length, 0);
      if (records.length) assert.equal((await db.select().from(matchReplays)
        .where(inArray(matchReplays.matchId, records.map(({ id }) => id)))).length, 0);
    } finally {
      await getPool().end();
    }
  }
  await verifyCExample();
  console.log(`Engine E2E passed and fixtures removed: ${(performance.now() - begin).toFixed(0)} ms`);
}

void main();
