import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { eq, inArray } from "drizzle-orm";
import "next/dist/server/node-environment-baseline.js";

import type { EngineObservation, EngineStep } from "./eval-engine";
import type { Match } from "@/db/schema";

// Run against a migrated, disposable PostgreSQL database with NODE_OPTIONS=--conditions=react-server.
const databaseUrl = process.env.SPECTATOR_TEST_DATABASE_URL;

const observation: EngineObservation = {
  v: "sp-ai/1", id: "decision-1", knowledgeVersion: "test",
  context: { round: 1, phase: "PREP", kind: "prep", deadline: 0, remaining: 64 },
  public: { stageId: null, hiddenRound: 15, bossId: null, hiddenBossId: null, bossPairs: null },
  private: { playerId: "seat:0", lp: 12, funds: 3, bandId: null, board: [], hand: [], temp: [], bonds: [],
    deployCap: 5, deployCount: 0, stats: { leaks: 0 },
    shop: { level: 1, maxLevel: 6, upgradePrice: 5, refreshPrice: 2, frozen: false, freeRefreshes: 0, slots: [] } },
};

test("spectator visibility and settlement on PostgreSQL", {
  skip: databaseUrl ? false : "SPECTATOR_TEST_DATABASE_URL supplies a migrated disposable PostgreSQL database",
}, async t => {
  process.env.DATABASE_URL = databaseUrl!;
  const { db, getPool } = await import("@/db");
  const { agents, apiTokens, evalRuns, evalSuites, leaderboardEntries, matchFrames, matches, users } = await import("@/db/schema");
  const { authenticateBearerToken, generateApiToken } = await import("./api-tokens");
  const { newAgent, agentPatch } = await import("./console-agents");
  const { actOnMatch, getMatch, getRun } = await import("./evaluations");
  const { evalEngine } = await import("./eval-engine");
  const { extractSpectatorFrame, frameRecord } = await import("./match-frames");
  const { getSpectatorAgentBySlug, getSpectatorFrames, getSpectatorFrameViewPage, getSpectatorMatch,
    getSpectatorRun, listSpectatorRuns } = await import("./spectator");
  const { getRecentEvaluations } = await import("./terminal-data");
  const { GET: matchRoute } = await import("../app/api/v1/matches/[id]/route");
  const { GET: runRoute } = await import("../app/api/v1/eval-runs/[id]/route");
  const { workAsyncStorage } = await import("next/dist/server/app-render/work-async-storage.external.js");

  const owner = { id: randomUUID() };
  const suiteId = randomUUID();
  const suiteIds = [suiteId];
  const rules = { gameVersion: "act3autochess@V3_1_1", gameMode: "solo", difficulty: "NORMAL" };
  t.after(async () => {
    try {
      await db.delete(users).where(eq(users.id, owner.id));
      await db.delete(evalSuites).where(inArray(evalSuites.id, suiteIds));
    } finally {
      await getPool().end();
    }
  });
  await db.insert(users).values({ ...owner, name: "Spectator test", username: owner.id, email: `${owner.id}@example.invalid` });
  const [agent] = await db.insert(agents).values({ userId: owner.id, slug: owner.id,
    name: "Test agent", category: "algorithm", isPublic: true }).returning();
  const [otherAgent] = await db.insert(agents).values({ userId: owner.id, slug: randomUUID(),
    name: "Other agent", category: "algorithm", isPublic: true }).returning();
  await db.insert(evalSuites).values({ id: suiteId, name: "Test suite", ...rules, seeds: [42], stepTimeoutMs: 30_000 });
  const { plaintext, keyPrefix, keyHash } = generateApiToken();
  const [token] = await db.insert(apiTokens).values({ agentId: agent.id, userId: owner.id, name: "test", keyPrefix, keyHash }).returning();
  const request = (path: string) => new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${plaintext}` } });
  const identity = await authenticateBearerToken(request("/api/v1/matches"));
  const release = t.mock.method(evalEngine, "release", async (id: string) => { assert.ok(id); });
  const cursor = { afterStep: -1, limit: 200 };

  async function addRun(verificationTier = "api_self_reported", agentId = agent.id) {
    const [run] = await db.insert(evalRuns).values({
      suiteId, agentId, userId: owner.id, totalMatches: 1, verificationTier,
    }).returning();
    return run;
  }

  async function addMatch(options: { runId?: string; agentId?: string; expired?: "step" | "match"; sandbox?: boolean } = {}) {
    const now = Date.now();
    const agentId = options.agentId ?? agent.id;
    const [match] = await db.insert(matches).values({
      ...rules, userId: owner.id, agentId, apiTokenId: agentId === agent.id ? token.id : null, seed: 42,
      kind: options.runId ? "ranked" : "practice", evalRunId: options.runId, runMatchIndex: options.runId ? 0 : null,
      currentStep: options.sandbox ? 7 : 0, currentRound: 1, currentPhase: "PREP", inputTokens: 35,
      expiresAt: new Date(now + (options.expired === "match" ? -1000 : 300_000)),
      summaryJson: { observation, decisionOpenedAt: now - (options.expired === "step" ? 60_000 : 0), engineCommit: "test" },
    }).returning();
    if (!options.sandbox) {
      await db.insert(matchFrames).values(frameRecord(match.id, extractSpectatorFrame(observation, { step: 0, timestamp: new Date() })));
    }
    return match;
  }

  async function assertFrames(match: Match, phase: string) {
    const frames = await db.select({ step: matchFrames.step, phase: matchFrames.phase })
      .from(matchFrames).where(eq(matchFrames.matchId, match.id)).orderBy(matchFrames.step);
    assert.deepEqual(frames, [{ step: 0, phase: "PREP" }, { step: 1, phase }]);
  }

  async function addProfile({ isPublic = true, archivedAt = null as Date | null } = {}) {
    const [profile] = await db.insert(agents).values({ userId: owner.id, slug: randomUUID(),
      name: "Overview agent", description: "Test profile", category: "algorithm", isPublic, archivedAt }).returning();
    return profile;
  }

  function assertSafeOverview(overview: Awaited<ReturnType<typeof getSpectatorAgentBySlug>>) {
    assert.doesNotMatch(JSON.stringify(overview), /"(seed|seeds|userId|email|apiTokenId|token|keyHash)":/);
  }

  await t.test("agent create and update input rejects repository URLs with embedded credentials", () => {
    const fields = { slug: "test-agent", name: "Test agent", category: "algorithm" };
    for (const repoUrl of ["https://user:pass@example.com/repo", "https://user@example.com/repo", "https://:pass@example.com/repo"]) {
      assert.equal(newAgent.safeParse({ ...fields, repoUrl }).success, false);
      assert.equal(agentPatch.safeParse({ repoUrl }).success, false);
    }
    const repoUrl = "https://example.com/repo";
    assert.equal(newAgent.parse({ ...fields, repoUrl }).repoUrl, repoUrl);
    assert.equal(agentPatch.parse({ repoUrl: null }).repoUrl, null);
  });

  await t.test("public agent overviews expose standings and ranked runs, including aggregate-only sandbox runs", async () => {
    const profile = await addProfile();
    const practice = await addMatch({ agentId: profile.id, expired: "match" });
    const ranked = await addRun("api_self_reported", profile.id);
    const sandbox = await addRun("sandbox_verified", profile.id);
    await db.update(evalRuns).set({ status: "completed", compositeScore: 700 }).where(eq(evalRuns.id, sandbox.id));
    const inactiveSuite = randomUUID();
    suiteIds.push(inactiveSuite);
    await db.insert(evalSuites).values({ id: inactiveSuite, name: "Inactive suite", ...rules, seeds: [42], isActive: false });
    const [historical] = await db.insert(evalRuns).values({ agentId: profile.id, userId: owner.id,
      suiteId: inactiveSuite, totalMatches: 1, status: "completed" }).returning();
    await db.insert(leaderboardEntries).values([sandbox, historical].map(run => ({
      suiteId: run.suiteId, agentId: profile.id, bestRunId: run.id, verificationTier: run.verificationTier,
      category: profile.category, compositeScore: 700, winRate: 1, avgBossDamageShare: 0, avgRoundsPassed: 12,
    })));

    for (const viewer of [null, { id: randomUUID() }]) {
      const detail = await getSpectatorAgentBySlug(viewer, profile.slug);
      assert.equal(detail.isOwner, false);
      assert.equal(detail.agent.owner, owner.id);
      assert.equal(detail.agent.description, profile.description);
      assert.deepEqual(detail.standings.map(entry => entry.bestRunId), [sandbox.id]);
      assert.deepEqual(detail.liveRuns.map(run => run.id), [ranked.id]);
      assert.deepEqual(new Set(detail.runs.map(run => run.id)), new Set([ranked.id, sandbox.id, historical.id]));
      assert.equal(detail.limit, 20);
      assert.equal(detail.totalRuns, 3);
      const locked = detail.runs.find(run => run.id === sandbox.id);
      assert.deepEqual([locked?.canSpectate, locked?.spectateReason, locked?.compositeScore], [false, "sandbox_verified", 700]);
      assert.deepEqual(detail.practices, []);
      assertSafeOverview(detail);
    }
    const page = await getSpectatorAgentBySlug(null, profile.slug, { limit: 1, suiteId });
    assert.equal(page.totalRuns, 2);
    assert.equal(page.hasMore, true);
    assert.equal(page.selectedSuiteId, suiteId);
    assert.deepEqual(new Set(page.availableSuites.map(suite => suite.id)), new Set([suiteId, inactiveSuite]));
    const invalidFilter = await getSpectatorAgentBySlug(null, profile.slug, { suiteId: randomUUID() });
    assert.equal(invalidFilter.selectedSuiteId, undefined);
    assert.equal(invalidFilter.totalRuns, 3);
    const next = await getSpectatorAgentBySlug(null, profile.slug, { limit: 1, offset: 1, suiteId });
    assert.notEqual(next.runs[0].id, page.runs[0].id);
    assert.equal(next.hasMore, false);
    const completed = await getSpectatorAgentBySlug(null, profile.slug, { suiteId, status: "completed" });
    assert.deepEqual(completed.runs.map(run => run.id), [sandbox.id]);
    assert.equal(completed.totalRuns, 1);
    assert.equal((await db.query.matches.findFirst({ where: eq(matches.id, practice.id) }))?.status, "active");
  });

  await t.test("missing, private and archived agent overviews return the same 404 to outsiders before settlement", async () => {
    for (const profile of [await addProfile({ isPublic: false }), await addProfile({ archivedAt: new Date() })]) {
      const run = await addRun("api_self_reported", profile.id);
      const match = await addMatch({ agentId: profile.id, runId: run.id, expired: "step" });
      for (const viewer of [null, { id: randomUUID() }]) {
        const notFound = { status: 404, code: "agent_not_found" };
        await assert.rejects(getSpectatorAgentBySlug(viewer, profile.slug), notFound);
        await assert.rejects(getSpectatorAgentBySlug(viewer, randomUUID()), notFound);
      }
      assert.equal((await db.query.matches.findFirst({ where: eq(matches.id, match.id) }))?.status, "active");
      assert.ok(!release.mock.calls.some(call => call.arguments[0] === match.id));
    }
  });

  await t.test("the private agent owner sees practices and ranked runs after expired matches settle", async () => {
    const profile = await addProfile({ isPublic: false });
    const run = await addRun("api_self_reported", profile.id);
    const ranked = await addMatch({ agentId: profile.id, runId: run.id, expired: "step" });
    const practice = await addMatch({ agentId: profile.id, expired: "match" });
    const detail = await getSpectatorAgentBySlug(owner, profile.slug);
    assert.equal(detail.isOwner, true);
    assert.equal(detail.agent.id, profile.id);
    assert.deepEqual(detail.runs.map(entry => [entry.id, entry.status, entry.completedMatches]), [[run.id, "completed", 1]]);
    assert.deepEqual(detail.liveRuns, []);
    assert.deepEqual(detail.practices.map(match => [match.id, match.status]), [[practice.id, "timeout"]]);
    assertSafeOverview(detail);
    await assertFrames(ranked, "RESULT");
    await assertFrames(practice, "RESULT");
  });

  await t.test("console settles only the selected owner's expired matches", async () => {
    const practice = await addMatch({ expired: "match" });
    const run = await addRun();
    const ranked = await addMatch({ runId: run.id, expired: "step" });
    const outside = await addMatch({ agentId: otherAgent.id, expired: "match" });
    assert.deepEqual(await getRecentEvaluations(randomUUID(), agent.id), { runs: [], practices: [] });
    const before = await db.query.matches.findFirst({ where: eq(matches.id, practice.id) });
    assert.equal(before?.status, "active");

    const recent = await getRecentEvaluations(owner.id, agent.id);
    assert.equal(recent.practices.find(match => match.id === practice.id)?.status, "timeout");
    assert.equal(recent.runs.find(entry => entry.id === run.id)?.status, "completed");
    assert.equal((await db.query.matches.findFirst({ where: eq(matches.id, outside.id) }))?.status, "active");
    await assertFrames(practice, "RESULT");
    await assertFrames(ranked, "RESULT");
  });

  await t.test("run list settles the final expired match before filtering and paginating", async () => {
    const fresh = await addRun();
    await addMatch({ runId: fresh.id });
    const run = await addRun();
    const expired = await addMatch({ runId: run.id, expired: "step" });
    const outsideRun = await addRun("api_self_reported", otherAgent.id);
    const outside = await addMatch({ runId: outsideRun.id, agentId: otherAgent.id, expired: "step" });
    const filter = { agentSlug: agent.slug, limit: 1, offset: 0 };

    const page = await listSpectatorRuns(null, { ...filter, status: "running" });
    assert.deepEqual(page.runs.map(entry => entry.id), [fresh.id]);
    assert.equal(page.hasMore, false);
    const completed = await listSpectatorRuns(null, { ...filter, status: "completed" });
    assert.equal(completed.runs[0]?.id, run.id);
    assert.equal((await db.query.matches.findFirst({ where: eq(matches.id, outside.id) }))?.status, "active");
    await assertFrames(expired, "RESULT");
  });

  await t.test("sandbox progress is absent from the owner's v1 getMatch, getRun and route responses", async () => {
    const run = await addRun("sandbox_verified");
    const match = await addMatch({ runId: run.id, sandbox: true });
    const matchResponse = await getMatch(identity, match.id);
    const runResponse = await getRun(identity, run.id);
    function redacted(payload: Record<string, unknown>) {
      const projection = (payload.match ?? (payload.matches as unknown[])[0]) as Record<string, unknown>;
      for (const key of ["currentStep", "currentRound", "currentPhase", "decisionId"]) assert.equal(projection[key], null, key);
      assert.equal("observation" in projection || "observation" in payload, false);
      assert.equal(projection.status, "active");
      assert.equal(projection.inputTokens, 35);
    }
    redacted(matchResponse);
    redacted(runResponse);
    // Supply the Next request boundary in-process; GET still authenticates the real test token and serializes the response.
    for (const [id, endpoint, handler] of [
      [match.id, "matches", matchRoute], [run.id, "eval-runs", runRoute],
    ] as const) {
      const url = `/api/v1/${endpoint}/${id}`;
      const response = await workAsyncStorage.run({ route: url, forceStatic: true } as never,
        () => handler(request(url), { params: Promise.resolve({ id }) }));
      assert.equal(response.status, 200);
      redacted(await response.json());
    }
  });

  await t.test("practice expiry settles on an authorized detail read, never on an anonymous probe", async () => {
    const match = await addMatch({ expired: "match" });
    await assert.rejects(getSpectatorMatch(null, match.id), { status: 404 });
    const [active] = await db.select({ status: matches.status }).from(matches).where(eq(matches.id, match.id));
    assert.equal(active.status, "active");
    const detail = await getSpectatorMatch(owner, match.id);
    assert.deepEqual([detail.match.status, detail.latestStep, detail.frameCount], ["timeout", 1, 2]);
    const page = await getSpectatorFrameViewPage(owner, match.id, cursor);
    assert.deepEqual([page.matchStatus, page.terminalMeta?.access, page.terminalMeta?.outcome], ["timeout", "REPLAY", "TIMEOUT"]);
    assert.equal(release.mock.calls.filter(call => call.arguments[0] === match.id).length, 1);
    await assertFrames(match, "RESULT");
  });

  await t.test("both frame readers and the run reader can settle a ranked step deadline", async () => {
    for (const entry of ["raw", "view", "run"] as const) {
      const run = await addRun();
      const match = await addMatch({ expired: "step", runId: run.id });
      if (entry === "raw") assert.equal((await getSpectatorFrames(null, match.id, cursor)).matchStatus, "timeout");
      if (entry === "view") assert.equal((await getSpectatorFrameViewPage(null, match.id, cursor)).matchStatus, "timeout");
      if (entry === "run") assert.equal((await getSpectatorRun(null, run.id)).matches[0].status, "timeout");
      const settled = await getSpectatorRun(null, run.id);
      assert.deepEqual([settled.run.status, settled.run.completedMatches], ["completed", 1]);
      await assertFrames(match, "RESULT");
    }
  });

  await t.test("expired sandbox settles aggregates without writing a trajectory", async () => {
    const run = await addRun("sandbox_verified");
    const match = await addMatch({ runId: run.id, expired: "step", sandbox: true });
    await assert.rejects(getSpectatorFrameViewPage(owner, match.id, cursor), { status: 403 });
    const detail = await getSpectatorRun(owner, run.id);
    assert.equal(detail.run.completedMatches, 1);
    assert.deepEqual([detail.matches[0].status, detail.matches[0].currentStep], ["timeout", null]);
    assert.deepEqual(await db.select().from(matchFrames).where(eq(matchFrames.matchId, match.id)), []);
  });

  const ready = { v: "sp-ai/1" as const, id: observation.id, intents: [{ t: "g.ready" }], done: true };

  await t.test("act completing under the agent lock wins over an expired spectator read", async st => {
    const match = await addMatch();
    assert.equal((await getSpectatorFrameViewPage(owner, match.id, cursor)).matchStatus, "active");
    const { promise: entered, resolve: onEnter } = Promise.withResolvers<void>();
    const { promise: exit, resolve: onExit } = Promise.withResolvers<void>();
    const engineResult: EngineStep = {
      done: true, summary: { round: 1, reason: "victory", victory: true, durationMs: 10, stageId: null },
      metrics: { victory: true, roundsPassed: 1, finalLP: 12, bossDamage: 0, bossPoolMax: 0,
        bossDamageShare: 0, leaksTotal: 0, hiddenReached: false, hiddenCleared: false, endReason: "victory", externalFallbacks: 0 },
      replay: { engineCommit: "test", protocolVersion: "sp-ai/1" },
    };
    st.mock.method(evalEngine, "advance", async () => { onEnter(); await exit; return engineResult; });
    const act = actOnMatch(identity, match.id, ready);
    await Promise.race([entered, act.then(() => assert.fail("act must reach the engine first"))]);
    let read: ReturnType<typeof getSpectatorFrameViewPage> | undefined;
    try {
      // The database clock passes the deadline while act is still holding the agent lock.
      await db.update(matches).set({ expiresAt: new Date(0) }).where(eq(matches.id, match.id));
      read = getSpectatorFrameViewPage(owner, match.id, cursor);
      const until = Date.now() + 5_000;
      for (;;) {
        const { rows: [waiting] } = await getPool().query<{ blocked: boolean }>(
          `select exists(select from pg_stat_activity where datname=current_database()
            and wait_event_type='Lock' and query like 'select % from "agents" % for update%') as blocked`);
        if (waiting.blocked) break;
        if (Date.now() >= until) assert.fail("spectator read did not wait for the agent lock");
        await delay(10);
      }
    } finally {
      onExit();
      await Promise.allSettled([act, read]);
    }
    assert.equal((await act).match.status, "finished");
    const page = await read!;
    assert.equal(page.matchStatus, "finished");
    assert.equal(page.terminalMeta?.outcome, "WIN");
    await assertFrames(match, "RESULT");
  });

  await t.test("simultaneous polls and a late act write a single timeout frame", async st => {
    const match = await addMatch({ expired: "match" });
    const advance = st.mock.method(evalEngine, "advance", async () => assert.fail("expired act must never advance"));
    const [one, two, lateAct] = await Promise.allSettled([
      getSpectatorFrames(owner, match.id, cursor), getSpectatorFrameViewPage(owner, match.id, cursor),
      actOnMatch(identity, match.id, ready),
    ]);
    assert.equal(one.status === "fulfilled" && one.value.matchStatus, "timeout");
    assert.equal(two.status === "fulfilled" && two.value.matchStatus, "timeout");
    if (lateAct.status === "rejected") assert.equal(lateAct.reason.code, "match_ended");
    else assert.equal(lateAct.value.match.status, "timeout");
    assert.equal(advance.mock.callCount(), 0);
    await assertFrames(match, "RESULT");
  });
});
