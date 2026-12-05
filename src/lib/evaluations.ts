import { randomInt } from "node:crypto";

import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  AGENT_CATEGORIES, DIFFICULTIES, GAME_MODES, PROTOCOL_MODES, VERIFICATION_TIERS,
  agents, evalRuns, evalSuites, leaderboardEntries, matches,
  type EvalRun, type EvalSuite, type Match,
} from "@/db/schema";
import { ApiError } from "@/lib/api-response";
import { lockBearerAgent, requireScope, type BearerIdentity, type Transaction } from "@/lib/api-tokens";
import { decisionId, evalEngine, type EvalEngine, type EvalReply } from "@/lib/eval-engine";
import { finishMatchAndScore, leaderboardOrder } from "@/lib/eval-scoring";

const suiteId = z.string().trim().min(1).max(160);
const practiceLimits = { maxIntentsPerTurn: 64, stepTimeoutMs: 30_000, matchTimeoutMs: 300_000 };

export const newRun = z.strictObject({
  suiteId,
  agentVersionTag: z.string().trim().min(1).max(160).optional(),
});

export const newPracticeMatch = z.strictObject({
  gameVersion: z.string().trim().min(1).max(160).default("act3autochess@V3_1_1"),
  gameMode: z.enum(GAME_MODES).default("solo"),
  difficulty: z.enum(DIFFICULTIES).default("NORMAL"),
  protocolMode: z.enum(PROTOCOL_MODES).default("direct"),
  seed: z.int32().optional(),
});

export const leaderboardQuery = z.strictObject({
  suiteId: suiteId.optional(),
  category: z.enum(AGENT_CATEGORIES).optional(),
  verificationTier: z.enum(VERIFICATION_TIERS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export function publicMatch({ seed, summaryJson, ...match }: Match) {
  void summaryJson;
  return {
    ...match,
    ...(match.kind === "practice" ? { seed } : {}),
    decisionId: match.status === "active" ? decisionId(match) : null,
  };
}

export function listSuites() {
  return db.select({
    id: evalSuites.id,
    name: evalSuites.name,
    gameVersion: evalSuites.gameVersion,
    gameMode: evalSuites.gameMode,
    difficulty: evalSuites.difficulty,
    protocolMode: evalSuites.protocolMode,
    seedCount: sql<number>`cardinality(${evalSuites.seeds})`,
    stepTimeoutMs: evalSuites.stepTimeoutMs,
    matchTimeoutMs: evalSuites.matchTimeoutMs,
    maxIntentsPerTurn: evalSuites.maxIntentsPerTurn,
    isRanked: evalSuites.isRanked,
    isActive: evalSuites.isActive,
    createdAt: evalSuites.createdAt,
  }).from(evalSuites).where(eq(evalSuites.isActive, true)).orderBy(evalSuites.id);
}

function matchOwner(identity: BearerIdentity) {
  return { userId: identity.user.id, agentId: identity.agent.id, apiTokenId: identity.token.id };
}

function matchExpiry(timeoutMs: number) {
  return sql`now() + ${timeoutMs} * interval '1 millisecond'`;
}

async function transactionTimeMs(tx: Transaction) {
  const { rows: [row] } = await tx.execute<{ epoch_ms: number }>(
    sql`select floor(extract(epoch from now()) * 1000)::double precision as epoch_ms`,
  );
  return row.epoch_ms;
}

async function enforceMatchLimit(tx: Transaction, identity: BearerIdentity) {
  const [row] = await tx.select({ count: sql<number>`count(*)::integer` }).from(matches)
    .where(and(eq(matches.apiTokenId, identity.token.id), eq(matches.status, "active"),
      or(isNull(matches.expiresAt), gt(matches.expiresAt, sql`now()`))));
  if (row.count >= identity.token.maxConcurrentMatches) {
    throw new ApiError(409, "match_limit", "The token has reached its active match limit.");
  }
}

async function allocateRankedMatch(
  tx: Transaction, identity: BearerIdentity, run: EvalRun, suite: EvalSuite, index: number,
) {
  await enforceMatchLimit(tx, identity);
  const [match] = await tx.insert(matches).values({
    ...matchOwner(identity),
    evalRunId: run.id,
    runMatchIndex: index,
    kind: "ranked",
    gameVersion: suite.gameVersion,
    gameMode: suite.gameMode,
    difficulty: suite.difficulty,
    protocolMode: suite.protocolMode,
    seed: suite.seeds[index],
    expiresAt: matchExpiry(suite.matchTimeoutMs),
  }).returning();
  return publicMatch(match);
}

export function createRun(identity: BearerIdentity, input: z.infer<typeof newRun>) {
  return db.transaction(async (tx) => {
    await lockBearerAgent(tx, identity);
    const [suite] = await tx.select().from(evalSuites).where(and(
      eq(evalSuites.id, input.suiteId), eq(evalSuites.isActive, true), eq(evalSuites.isRanked, true),
    ));
    if (!suite) throw new ApiError(404, "suite_not_found", "Ranked suite not found.");
    if (!suite.seeds.length) throw new ApiError(409, "empty_suite", "This suite has no matches.");

    const [run] = await tx.insert(evalRuns).values({
      ...input, ...matchOwner(identity), totalMatches: suite.seeds.length,
    }).returning();
    const match = await allocateRankedMatch(tx, identity, run, suite, 0);
    return { run, match };
  });
}

async function ownedRun(conn: typeof db | Transaction, identity: BearerIdentity, id: string) {
  const [run] = await conn.select().from(evalRuns).where(and(
    eq(evalRuns.id, id), eq(evalRuns.agentId, identity.agent.id), eq(evalRuns.userId, identity.user.id),
  ));
  if (!run) throw new ApiError(404, "run_not_found", "Evaluation run not found.");
  return run;
}

export async function getRun(identity: BearerIdentity, id: string) {
  const run = await ownedRun(db, identity, id);
  const rows = await db.select().from(matches)
    .where(eq(matches.evalRunId, id)).orderBy(matches.runMatchIndex);
  return { run, matches: rows.map(publicMatch) };
}

export function nextRankedMatch(identity: BearerIdentity, id: string) {
  return db.transaction(async (tx) => {
    await lockBearerAgent(tx, identity);
    let run = await ownedRun(tx, identity, id);
    if (run.status !== "running") return { run, match: null };

    const [latest] = await tx.select().from(matches).where(eq(matches.evalRunId, id))
      .orderBy(desc(matches.runMatchIndex)).limit(1);
    if (latest.status === "active") {
      if (!latest.expiresAt || latest.expiresAt.getTime() > await transactionTimeMs(tx)) {
        return { run, match: publicMatch(latest) };
      }
      if (!evalEngine) throw engineUnavailable();
      await finishMatchAndScore(tx, latest.id, { status: "timeout" });
      run = await ownedRun(tx, identity, id);
      if (run.status !== "running") return { run, match: null };
    }

    const [suite] = await tx.select().from(evalSuites).where(eq(evalSuites.id, run.suiteId));
    const index = (latest.runMatchIndex ?? -1) + 1;
    if (suite.seeds.length !== run.totalMatches || index >= run.totalMatches) {
      throw new ApiError(409, "suite_changed", "The run can no longer allocate a suite seed.");
    }
    return { run, match: await allocateRankedMatch(tx, identity, run, suite, index) };
  });
}

export function createPracticeMatch(identity: BearerIdentity, input: z.infer<typeof newPracticeMatch>) {
  return db.transaction(async (tx) => {
    await lockBearerAgent(tx, identity);
    await enforceMatchLimit(tx, identity);
    const [match] = await tx.insert(matches).values({
      ...input, ...matchOwner(identity), kind: "practice",
      seed: input.seed ?? randomInt(1, 2 ** 31),
      expiresAt: matchExpiry(practiceLimits.matchTimeoutMs),
    }).returning();
    return publicMatch(match);
  });
}

async function ownedMatch(conn: typeof db | Transaction, identity: BearerIdentity, id: string) {
  const [match] = await conn.select().from(matches).where(and(
    eq(matches.id, id), eq(matches.agentId, identity.agent.id), eq(matches.userId, identity.user.id),
  ));
  if (!match) throw new ApiError(404, "match_not_found", "Match not found.");
  requireScope(identity.token, match.kind === "ranked" ? "eval:ranked" : "eval:practice");
  return match;
}

export async function getMatch(identity: BearerIdentity, id: string) {
  return publicMatch(await ownedMatch(db, identity, id));
}

function engineUnavailable() {
  return new ApiError(503, "engine_unavailable", "The evaluation engine is unavailable.");
}

export function actOnMatch(
  identity: BearerIdentity, id: string, reply: EvalReply, engine: EvalEngine | undefined = evalEngine,
) {
  return db.transaction(async (tx) => {
    await lockBearerAgent(tx, identity);
    const match = await ownedMatch(tx, identity, id);
    if (match.status !== "active") throw new ApiError(409, "match_ended", "The match has ended.");
    if (reply.id !== decisionId(match)) throw new ApiError(409, "stale_decision", "The decision ID is out of date.");
    if ((match.protocolMode === "direct") !== ("intents" in reply)) {
      throw new ApiError(400, "protocol_mode", "The reply does not match the protocol mode.");
    }

    const [limits] = match.evalRunId
      ? await tx.select({
        stepTimeoutMs: evalSuites.stepTimeoutMs, maxIntentsPerTurn: evalSuites.maxIntentsPerTurn,
      }).from(evalRuns).innerJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId))
        .where(eq(evalRuns.id, match.evalRunId))
      : [practiceLimits];
    if ("intents" in reply && reply.intents.length > limits.maxIntentsPerTurn) {
      throw new ApiError(400, "intent_limit", "The reply exceeds the intent limit.");
    }
    if (!engine) throw engineUnavailable();

    const receivedAt = await transactionTimeMs(tx);
    const openedAt = match.summaryJson?.decisionOpenedAt;
    const decisionMs = Math.max(0, receivedAt - (typeof openedAt === "number" ? openedAt : match.startedAt.getTime()));
    if ((match.expiresAt && match.expiresAt.getTime() <= receivedAt) || decisionMs > limits.stepTimeoutMs) {
      const finished = await finishMatchAndScore(tx, id, { status: "timeout" });
      return publicMatch(finished!);
    }

    const intMax = 2 ** 31 - 1;
    const inputTokens = match.inputTokens + (reply.usage?.inputTokens ?? 0);
    const outputTokens = match.outputTokens + (reply.usage?.outputTokens ?? 0);
    if (inputTokens > intMax || outputTokens > intMax) {
      throw new ApiError(400, "usage_limit", "Reported usage exceeds the match counter range.");
    }

    const step = await engine.advance(match, reply);
    if (!step.accepted) throw new ApiError(422, "invalid_action", "The engine rejected the reply.");

    const [updated] = await tx.update(matches).set({
      currentStep: match.currentStep + 1,
      currentRound: step.round,
      currentPhase: step.phase,
      totalCalls: match.totalCalls + 1,
      totalDecisionMs: match.totalDecisionMs + decisionMs,
      inputTokens,
      outputTokens,
      summaryJson: sql`jsonb_build_object(
        'engineState', ${JSON.stringify(step.state)}::jsonb,
        'decisionOpenedAt', floor(extract(epoch from clock_timestamp()) * 1000)::bigint
      )`,
    }).where(eq(matches.id, id)).returning();

    if (!step.result) return publicMatch(updated);
    const finished = await finishMatchAndScore(tx, id, { status: "finished", result: step.result });
    return publicMatch(finished!);
  });
}

export function getLeaderboard(filters: z.infer<typeof leaderboardQuery>) {
  return db.select({
    id: leaderboardEntries.id,
    suiteId: leaderboardEntries.suiteId,
    agent: { id: agents.id, name: agents.name, slug: agents.slug, category: agents.category },
    bestRunId: leaderboardEntries.bestRunId,
    verificationTier: leaderboardEntries.verificationTier,
    compositeScore: leaderboardEntries.compositeScore,
    winRate: leaderboardEntries.winRate,
    avgBossDamageShare: leaderboardEntries.avgBossDamageShare,
    avgRoundsPassed: leaderboardEntries.avgRoundsPassed,
    avgDecisionMs: leaderboardEntries.avgDecisionMs,
    updatedAt: leaderboardEntries.updatedAt,
  }).from(leaderboardEntries).innerJoin(agents, eq(agents.id, leaderboardEntries.agentId))
    .where(and(
      eq(agents.isPublic, true), isNull(agents.archivedAt),
      filters.suiteId ? eq(leaderboardEntries.suiteId, filters.suiteId) : undefined,
      filters.category ? eq(leaderboardEntries.category, filters.category) : undefined,
      filters.verificationTier ? eq(leaderboardEntries.verificationTier, filters.verificationTier) : undefined,
    )).orderBy(leaderboardOrder()).limit(filters.limit).offset(filters.offset);
}
