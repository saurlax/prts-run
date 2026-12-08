import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";

import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { config } from "dotenv";
import { and, eq, inArray } from "drizzle-orm";

import { agents, apiTokens, evalRuns, evalSuites, leaderboardEntries, matches, users } from "../src/db/schema";
import { playMatch } from "./engine-playback";

config({ path: [".env.local", ".env"], quiet: true });

const base = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";
const postfix = randomUUID();
const emails = [`verify-${postfix}@example.com`, `verify-other-${postfix}@example.com`];
const fixtureSuite = `verify-${postfix}`;

type Credentials = { cookie: string } | { bearer: string };

async function call(path: string, status: number, options: {
  method?: string; credentials?: Credentials; body?: unknown; headers?: HeadersInit;
} = {}) {
  const { method = "GET", credentials, body } = options;
  const headers = new Headers(options.headers);
  headers.set("Origin", new URL(base).origin);
  if (credentials && "cookie" in credentials) headers.set("Cookie", credentials.cookie);
  if (credentials && "bearer" in credentials) headers.set("Authorization", `Bearer ${credentials.bearer}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(new URL(path, base), {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}

function assertPrivateFieldsAbsent(value: unknown) {
  assert.ok(!/"(?:seeds?|keyHash|summaryJson|engineState)"\s*:/.test(JSON.stringify(value)),
    "Response contains a private field.");
}

async function main() {
  const { db, getPool } = await import("../src/db");
  const { authDatabase } = await import("../src/db/auth-adapter");
  const { evalEngine } = await import("../src/lib/eval-engine");
  const { arenaScore, finishMatchAndScore, upsertLeaderboardEntry } = await import("../src/lib/eval-scoring");

  try {
    assert.equal(arenaScore(0, 0, 0), 0);
    assert.equal(arenaScore(0.05, 0.2252, 12.5), 211.3);
    assert.equal(arenaScore(1, 1, 20), 1000);
    const connection = await getPool().query(
      "select current_database() as name, current_setting('server_version_num')::integer as version",
    );
    const configuredDatabase = new URL(process.env.DATABASE_URL!);
    assert.ok(configuredDatabase.hostname.endsWith(".neon.tech"), "Expected a Neon endpoint.");
    assert.equal(connection.rows[0].name, decodeURIComponent(configuredDatabase.pathname.slice(1)));
    assert.equal(Math.floor(connection.rows[0].version / 10000), 18);
    const tables = await getPool().query(
      "select tablename from pg_tables where schemaname = 'public' order by tablename",
    );
    assert.deepEqual(tables.rows.map(({ tablename }) => tablename), [
      "accounts", "agents", "api_tokens", "eval_runs", "eval_suites", "leaderboard_entries",
      "match_frames", "match_replays", "matches", "sessions", "users", "verifications",
    ]);
    const binding = await getPool().query(`
      select a.attnotnull, c.confdeltype, c.confrelid = 'public.agents'::regclass as references_agents,
        c.confkey = array[(select attnum from pg_attribute
          where attrelid = 'public.agents'::regclass and attname = 'id')] as references_id
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and c.conkey = array[a.attnum]
      where c.conrelid = 'public.api_tokens'::regclass and c.contype = 'f' and a.attname = 'agent_id'
    `);
    assert.deepEqual(binding.rows, [{ attnotnull: true, confdeltype: "c", references_agents: true, references_id: true }]);

    await call("/api/agents", 401);
    const disabledCredentials = { email: emails[0], password: randomUUID() };
    await call("/api/auth/sign-up/email", 400, { method: "POST", body: { name: "Backend Verification", ...disabledCredentials } });
    await call("/api/auth/sign-in/email", 400, { method: "POST", body: disabledCredentials });

    const secret = process.env.BETTER_AUTH_SECRET;
    assert.ok(secret, "Set BETTER_AUTH_SECRET to the secret used by the app under test.");
    const fixtureAuth = betterAuth({ database: authDatabase, baseURL: base, secret, plugins: [testUtils()] });
    const { test } = await fixtureAuth.$context;
    async function verifySession(email: string) {
      const user = await test.saveUser(test.createUser({ email, name: "Backend Verification" }));
      const headers = await test.getAuthHeaders({ userId: user.id });
      const cookie = headers.get("cookie");
      assert.ok(cookie, "Expected a Better Auth session cookie.");
      const session = await (await call("/api/auth/get-session", 200, { credentials: { cookie } })).json();
      assert.equal(session?.user.id, user.id);
      return { cookie };
    }
    const credentials = await verifySession(emails[0]);
    const other = await verifySession(emails[1]);

    const { agent } = await (await call("/api/agents", 201, { method: "POST", credentials,
      body: { slug: fixtureSuite, name: "Backend Verification", category: "algorithm" },
    })).json();
    const agentPath = `/api/agents/${agent.id}`;
    await call(agentPath, 404, { credentials: other });
    await call(agentPath, 200, { method: "PATCH", credentials, body: { name: "Verified Agent" } });
    await call("/api/agents", 200, { credentials });
    const { token, plaintext } = await (await call(`${agentPath}/tokens`, 201, {
      method: "POST", credentials, body: { name: "Verification" },
    })).json();
    assertPrivateFieldsAbsent(token);
    assert.ok(/^prts_live_[A-Za-z0-9_-]{43}$/.test(plaintext));
    assert.equal(token.agentId, agent.id);
    assert.ok(token.keyPrefix === plaintext.slice(0, 16));
    const [stored] = await db.select().from(apiTokens).where(eq(apiTokens.id, token.id));
    assert.ok(stored.keyHash === createHash("sha256").update(plaintext).digest("hex"));
    const tokens = await (await call(`${agentPath}/tokens`, 200, { credentials })).json();
    assertPrivateFieldsAbsent(tokens);
    assert.ok(!JSON.stringify(tokens).includes(plaintext));
    const bearer = { bearer: plaintext };
    const me = await (await call("/api/v1/me", 200, { credentials: bearer })).json();
    assert.equal(me.agent.id, agent.id);
    assert.ok(me.token.lastUsedAt);
    assertPrivateFieldsAbsent(me);

    const knowledgePath = "/api/v1/versions/act3autochess@V3_1_1/knowledge";
    const pack = await call(knowledgePath, 200, { credentials: bearer });
    const tag = pack.headers.get("etag");
    assert.equal(tag, `W/"${(await pack.json()).version}"`);
    assert.equal(pack.headers.get("cache-control"), "private, max-age=3600");
    const conditional = { headers: { "If-None-Match": `"previous", ${tag!.replace(/^W\//, "")}` } };
    const cached = await call(knowledgePath, 304, { credentials: bearer, ...conditional });
    assert.equal(cached.headers.get("etag"), tag);
    assert.equal(cached.headers.get("cache-control"), pack.headers.get("cache-control"));
    assert.equal(cached.headers.get("vary"), pack.headers.get("vary"));
    assert.equal(await cached.text(), "");
    await call(knowledgePath, 401, conditional);
    const variant = await call(`${knowledgePath}?difficulty=ABYSS`, 200, { credentials: bearer, ...conditional });
    assert.notEqual(variant.headers.get("etag"), tag);
    await variant.body?.cancel();

    const suites = await (await call("/api/v1/suites", 200, { credentials: bearer })).json();
    assertPrivateFieldsAbsent(suites);
    const officialIds = ["v3_1_1-solo-hard-s1", "v3_1_1-solo-abyss-s1", "v2_2-solo-abyss-s1"];
    const official = suites.suites.filter(({ id }: { id: string }) => officialIds.includes(id));
    assert.deepEqual(official.map(({ id }: { id: string }) => id), officialIds);
    for (const suite of official) {
      const { id } = suite;
      assert.equal(suite?.seedCount, 20, id);
      const [storedSuite] = await db.select().from(evalSuites).where(eq(evalSuites.id, id));
      assert.equal(new Set(storedSuite.seeds).size, 20);
    }

    await db.insert(evalSuites).values({
      id: fixtureSuite, name: "Verification", gameVersion: "act3autochess@V3_1_1",
      gameMode: "solo", difficulty: "ABYSS", seeds: [1234567, 1234568], stepTimeoutMs: 120_000,
    });
    const invalidDigest = { digestMode: "none", includeDigest: true };
    for (const [path, body] of [
      ["/api/v1/matches", invalidDigest], ["/api/v1/eval-runs", { suiteId: fixtureSuite, ...invalidDigest }],
    ] as const) {
      const rejected = await call(path, 400, { method: "POST", credentials: bearer, body });
      assert.equal((await rejected.json()).error.code, "invalid_input");
    }
    const firstMatch = await (await call("/api/v1/eval-runs", 201, {
      method: "POST", credentials: bearer, body: { suiteId: fixtureSuite },
    })).json();
    const { run, match } = firstMatch;
    assert.match(firstMatch.observation.digest.actionScope, /Compact shortcuts/);
    assert.equal(firstMatch.observation.context.stepTimeoutMs, 120_000);
    assert.ok(firstMatch.observation.context.deadline > Date.now());
    assert.equal(run.agentId, agent.id);
    assert.equal(match.runMatchIndex, 0);
    assertPrivateFieldsAbsent({ run, match });
    const [first] = await db.select().from(matches).where(eq(matches.id, match.id));
    assert.equal(first.seed, 1234567);
    assert.equal(first.summaryJson?.digestMode, "compact");
    assert.equal(first.summaryJson?.includeDigest, true);
    const runPath = `/api/v1/eval-runs/${run.id}`;
    const matchPath = `/api/v1/matches/${match.id}`;
    assertPrivateFieldsAbsent(await (await call(runPath, 200, { credentials: bearer })).json());
    assertPrivateFieldsAbsent(await (await call(matchPath, 200, { credentials: bearer })).json());
    const reply = { v: "sp-ai/1", id: match.decisionId, intents: [], done: true,
      usage: { inputTokens: 11, outputTokens: 7 } } as const;
    await call(`${matchPath}/act`, 400, { method: "POST", credentials: bearer, body: { ...reply, v: "invalid" } });
    await call(`${matchPath}/act`, 422, { method: "POST", credentials: bearer, body: reply });

    const practiceOpts = { method: "POST", credentials: bearer, body: { seed: -42, includeDigest: false } };
    const practice = await (await call("/api/v1/matches", 201, practiceOpts)).json();
    assert.equal(practice.match.seed, -42);
    assert.ok(!Object.hasOwn(practice.observation, "digest"));
    assert.equal(practice.observation.context.stepTimeoutMs, 30_000);
    assert.ok(practice.observation.context.deadline > Date.now());
    await call("/api/v1/matches", 409, practiceOpts);
    const expire = (id: string) => db.update(matches).set({ expiresAt: new Date(0) }).where(eq(matches.id, id));
    await expire(practice.match.id);
    await evalEngine.release(practice.match.id);
    for (const [options, mode] of [
      [{}, "compact"], [{ digestMode: "compact", includeDigest: true }, "compact"],
      [{ digestMode: "full" }, "full"], [{ includeDigest: true }, "full"], [{ digestMode: "none" }, "none"],
    ] as const) {
      const { match, observation } = await (await call("/api/v1/matches", 201, {
        ...practiceOpts, body: options,
      })).json();
      if (mode === "none") assert.equal(observation.digest, undefined);
      else assert.match(observation.digest.actionScope, mode === "compact" ? /Compact shortcuts/ : /Current-state shortcuts/);
      const [stored] = await db.select().from(matches).where(eq(matches.id, match.id));
      assert.equal(stored.summaryJson?.digestMode, mode);
      assert.equal(stored.summaryJson?.includeDigest, mode !== "none");
      await expire(match.id);
      await evalEngine.release(match.id);
    }

    const narrow = await (await call(`${agentPath}/tokens`, 201, {
      method: "POST", credentials, body: { name: "Practice only", scopes: ["eval:practice"] },
    })).json();
    await call(runPath, 403, { credentials: { bearer: narrow.plaintext } });
    await db.update(apiTokens).set({ expiresAt: new Date(0) }).where(eq(apiTokens.id, narrow.token.id));
    await call("/api/v1/me", 401, { credentials: { bearer: narrow.plaintext } });
    const sibling = await (await call("/api/agents", 201, {
      method: "POST", credentials, body: { slug: `${fixtureSuite}-sibling`, name: "Sibling", category: "rl" },
    })).json();
    const siblingToken = await (await call(`/api/agents/${sibling.agent.id}/tokens`, 201, {
      method: "POST", credentials, body: { name: "Sibling" },
    })).json();
    await call(runPath, 404, { credentials: { bearer: siblingToken.plaintext } });
    await call(matchPath, 404, { credentials: { bearer: siblingToken.plaintext } });

    const play = (initial: Parameters<typeof playMatch>[0]) => playMatch(initial, async (body) =>
      (await call(`/api/v1/matches/${initial.match.id}/act`, 200, { method: "POST", credentials: bearer, body })).json());
    const finished = await play(firstMatch);
    assert.ok(finished.match.totalDecisionMs > 0);
    assertPrivateFieldsAbsent(finished);
    await db.transaction(async (tx) => {
      assert.equal(await finishMatchAndScore(tx, match.id, { status: "timeout" }), undefined);
    });

    const next = { method: "POST", credentials: bearer };
    const responses = await Promise.all([call(`${runPath}/next`, 200, next), call(`${runPath}/next`, 200, next)]);
    const [second, retry] = await Promise.all(responses.map((response) => response.json()));
    assert.equal(second.match.id, retry.match.id);
    assert.equal(second.match.runMatchIndex, 1);
    assertPrivateFieldsAbsent(second);
    const [storedSecond] = await db.select().from(matches).where(eq(matches.id, second.match.id));
    assert.equal(storedSecond.seed, 1234568);
    assert.equal(storedSecond.summaryJson?.digestMode, "compact");
    assert.match(second.observation.digest.actionScope, /Compact shortcuts/);
    const finishedSecond = await play(second);
    const completed = await (await call(`${runPath}/next`, 200, next)).json();
    assert.equal(completed.run.status, "completed");
    assert.equal(completed.run.completedMatches, 2);
    assert.equal(completed.run.winRate, 0);
    assert.equal(completed.run.totalInputTokens, finished.match.inputTokens + finishedSecond.match.inputTokens);
    assert.equal(completed.match, null);
    assertPrivateFieldsAbsent(completed);

    const leaderboard = `/api/v1/leaderboard?suiteId=${fixtureSuite}&category=algorithm&verificationTier=api_self_reported`;
    const { entries } = await (await call(leaderboard, 200)).json();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].bestRunId, run.id);
    assert.ok(entries[0].compositeScore >= 0 && entries[0].compositeScore <= 1000);
    assert.equal(entries[0].compositeScore, completed.run.compositeScore);
    assert.equal(entries[0].compositeScore, Math.round(entries[0].avgRoundsPassed * 1000) / 100);
    assertPrivateFieldsAbsent(entries);
    const [completedRun] = await db.select().from(evalRuns).where(eq(evalRuns.id, run.id));
    const [weaker] = await db.insert(evalRuns).values({
      suiteId: fixtureSuite, userId: agent.userId, agentId: agent.id, totalMatches: 2,
      status: "completed", compositeScore: -1,
    }).returning();
    await db.transaction((tx) => upsertLeaderboardEntry(tx, {
      ...completedRun, id: weaker.id, compositeScore: -1, winRate: 0, avgBossDamageShare: 0, avgRoundsPassed: 0,
    }, "algorithm"));
    const [best] = await db.select().from(leaderboardEntries).where(eq(leaderboardEntries.suiteId, fixtureSuite));
    assert.equal(best.bestRunId, run.id);

    for (const options of [{}, { includeDigest: false }]) {
      const initial = await (await call("/api/v1/eval-runs", 201, {
        method: "POST", credentials: bearer, body: { suiteId: fixtureSuite, ...options },
      })).json();
      const nextPath = `/api/v1/eval-runs/${initial.run.id}/next`;
      const resumed = await (await call(nextPath, 200, next)).json();
      assert.deepEqual(resumed.observation, initial.observation);
      await expire(initial.match.id);
      const second = await (await call(nextPath, 200, next)).json();
      assert.equal(second.match.runMatchIndex, 1);
      if (options.includeDigest === false) assert.equal(second.observation.digest, undefined);
      else assert.match(second.observation.digest.actionScope, /Compact shortcuts/);
      assert.equal(second.observation.context.stepTimeoutMs, 120_000);
      assert.ok(second.observation.context.deadline > Date.now());
      const [timedOut] = await db.select().from(matches).where(eq(matches.id, initial.match.id));
      assert.equal(timedOut.status, "timeout");
      assert.equal(timedOut.summaryJson?.digestMode, options.includeDigest === false ? "none" : "compact");
    }

    await call(agentPath, 200, { method: "PATCH", credentials, body: { isPublic: false } });
    assert.equal((await (await call(leaderboard, 200)).json()).entries.length, 0);

    await call(`/api/tokens/${token.id}`, 404, { method: "DELETE", credentials: other });
    await call(`/api/tokens/${token.id}`, 204, { method: "DELETE", credentials });
    await call("/api/v1/me", 401, { credentials: bearer });
    await call(`/api/agents/${sibling.agent.id}`, 204, { method: "DELETE", credentials });
    await call("/api/v1/me", 401, { credentials: { bearer: siblingToken.plaintext } });
    const [revoked] = await db.select().from(apiTokens).where(and(
      eq(apiTokens.id, siblingToken.token.id), eq(apiTokens.agentId, sibling.agent.id),
    ));
    assert.ok(revoked.revokedAt);

    console.log("Verified PostgreSQL 18, authentication, knowledge revalidation, compact observations, time limits, settlement and Arena Score.");
  } finally {
    try {
      const active = await db.select({ id: matches.id }).from(matches)
        .innerJoin(users, eq(users.id, matches.userId))
        .where(and(inArray(users.email, emails), eq(matches.status, "active")));
      await db.transaction(async (tx) => {
        await tx.delete(users).where(inArray(users.email, emails));
        await tx.delete(evalSuites).where(eq(evalSuites.id, fixtureSuite));
      });
      await Promise.all(active.map(({ id }) => evalEngine.release(id)));
      assert.equal((await db.select().from(agents).where(eq(agents.slug, fixtureSuite))).length, 0);
      console.log("Removed verification records.");
    } finally {
      await getPool().end();
    }
  }
}

void main();
