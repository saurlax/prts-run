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
  const internal = (path: string, status: number, method = "GET", body?: unknown) =>
    call(engine, `/internal/${path}`, status, { method, body, headers: engineHeaders });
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
  const compact = await internal("sessions", 201, "POST", { gameVersion: classic, seed, includeDigest: false });
  try {
    assert.ok((await health()).activeSessions >= 1);
    assert.equal(compact.knowledgeVersion, b.version);
    assert.equal(compact.observation.v, "sp-ai/1");
    assert.equal(compact.observation.digest, undefined);
    assert.equal(compact.observation.context.stepTimeoutMs, 30_000);
    assert.ok(compact.observation.context.deadline > Date.now());
    privateSeedAbsent(compact.observation);
    const path = `sessions/${compact.sessionId}/act`;
    const reply = { v: "sp-ai/1", id: compact.observation.id, intents: [{ t: "g.band", bandId: b.bands[0].id }], done: true };
    const step = await internal(path, 200, "POST", reply);
    assert.equal(step.observation.digest, undefined);
    assert.equal(step.observation.context.stepTimeoutMs, 30_000);
    assert.ok(step.observation.context.deadline > Date.now());
    assert.deepEqual(await internal(path, 200, "POST", reply), step, "Retry should return the same transition");
  } finally {
    await internal(`sessions/${compact.sessionId}`, 204, "DELETE");
  }
  await internal(`sessions/${compact.sessionId}/act`, 410, "POST", {});
  console.log(`Engine health, version isolation, knowledge, deadlines, digest-free raw intents and retries: ${(performance.now() - now).toFixed(0)} ms`);
  return { internal };
}

async function main() {
  const begin = performance.now();
  const { internal } = await verifyService();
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
      gameVersion: modern, difficulty: "ABYSS", seed, stepTimeoutMs: 120_000,
    });
    sessions.add(repeated.sessionId);
    let step = repeated;
    for (const action of journal) {
      const observation: Observation = step.observation;
      assert.equal(observation.id, action.id);
      step = await internal(`sessions/${repeated.sessionId}/act`, 200, "POST", action);
    }
    assert.equal(step.done, true);
    assert.deepEqual(step.replay, stored.journalJson);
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
    const practicePath = `/matches/${example.matchId}/replay`;
    await call(api, `/api/v1${practicePath}`, 404);
    const practice = await authed(practicePath, 200);
    assert.equal(practice.journal.seed, seed);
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
