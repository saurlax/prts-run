import { randomInt } from "node:crypto";

import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  AGENT_CATEGORIES, DIFFICULTIES, GAME_MODES, PROTOCOL_MODES, VERIFICATION_TIERS,
  agents, evalRuns, evalSuites, leaderboardEntries, matchFrames, matchReplays, matches,
  type EvalRun, type EvalSuite, type Match,
} from "@/db/schema";
import { ApiError } from "@/lib/api-response";
import { lockBearerAgent, requireScope, type BearerIdentity, type Transaction } from "@/lib/api-tokens";
import { DIGEST_MODES, engineUnavailable, evalEngine, type DigestMode, type EngineObservation, type EvalReply } from "@/lib/eval-engine";
import { finishMatchAndScore, leaderboardOrder } from "@/lib/eval-scoring";
import { extractSpectatorFrame, frameRecord, settleSpectatorFrame } from "@/lib/match-frames";
import { isSpectatorTier, spectatorVisibility } from "@/lib/spectator-access";

const suiteId = z.string().trim().min(1).max(160);
const practiceLimits = { maxIntentsPerTurn: 64, stepTimeoutMs: 30_000, matchTimeoutMs: 300_000 };
const digestFields = {
  digestMode: z.enum(DIGEST_MODES).optional(),
  includeDigest: z.boolean().optional(),
};

function requestedDigestMode({ digestMode, includeDigest }: { digestMode?: DigestMode; includeDigest?: boolean }): DigestMode {
  if (digestMode !== undefined && includeDigest !== undefined && includeDigest !== (digestMode !== "none")) {
    throw new ApiError(400, "invalid_input", "digestMode and includeDigest must agree.");
  }
  return digestMode ?? (includeDigest === undefined ? "compact" : includeDigest ? "full" : "none");
}

function storedDigestMode(summaryJson: Match["summaryJson"]): DigestMode {
  return DIGEST_MODES.find(mode => mode === summaryJson?.digestMode)
    ?? (summaryJson?.includeDigest === false ? "none" : "full");
}

export const newRun = z.strictObject({
  suiteId,
  agentVersionTag: z.string().trim().min(1).max(160).optional(),
  ...digestFields,
});

export const newPracticeMatch = z.strictObject({
  gameVersion: z.string().trim().min(1).max(160).default("act3autochess@V3_1_1"),
  gameMode: z.enum(GAME_MODES).default("solo"),
  difficulty: z.enum(DIFFICULTIES).default("NORMAL"),
  protocolMode: z.enum(PROTOCOL_MODES).default("direct"),
  seed: z.int32().optional(),
  ...digestFields,
});

export const leaderboardQuery = z.strictObject({
  suiteId: suiteId.optional(),
  category: z.enum(AGENT_CATEGORIES).optional(),
  verificationTier: z.enum(VERIFICATION_TIERS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export function publicMatch({ seed, summaryJson, ...match }: Match, canSpectate = true) {
  const observation = summaryJson?.observation as EngineObservation | undefined;
  return {
    ...match,
    ...(canSpectate ? {} : { currentStep: null, currentRound: null, currentPhase: null }),
    ...(canSpectate && match.kind === "practice" ? { seed } : {}),
    decisionId: canSpectate && match.status === "active" ? observation?.id ?? null : null,
  };
}

function activeMatch(match: Match) {
  const observation = match.summaryJson?.observation as EngineObservation | undefined;
  if (!observation) throw engineUnavailable();
  return { match: publicMatch(match), observation };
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
  }).from(evalSuites).where(eq(evalSuites.isActive, true)).orderBy(desc(evalSuites.gameVersion), desc(evalSuites.id));
}

function matchOwner(identity: BearerIdentity) {
  return { userId: identity.user.id, agentId: identity.agent.id, apiTokenId: identity.token.id };
}

function observationState(observation: EngineObservation, engineCommit: string, digestMode: DigestMode, cachedTokens = 0) {
  return sql`jsonb_build_object(
    'observation', ${JSON.stringify(observation)}::jsonb,
    'engineCommit', ${engineCommit}::text,
    'digestMode', ${digestMode}::text,
    'includeDigest', ${digestMode !== "none"}::boolean,
    'cachedTokens', ${cachedTokens}::integer,
    'decisionOpenedAt', floor(extract(epoch from clock_timestamp()) * 1000)::bigint
  )`;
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

async function startMatch(tx: Transaction, match: Match, digestMode: DigestMode, limits: {
  maxIntentsPerTurn: number; stepTimeoutMs: number; matchTimeoutMs: number;
}) {
  const { observation, sessionId, engineCommit, spectator } = await evalEngine.start(
    match, digestMode, limits.maxIntentsPerTurn, limits.stepTimeoutMs,
  );
  if (sessionId !== match.id) throw engineUnavailable();
  const [updated] = await tx.update(matches).set({
    currentRound: observation.context.round,
    currentPhase: observation.context.phase,
    expiresAt: sql`clock_timestamp() + ${limits.matchTimeoutMs} * interval '1 millisecond'`,
    summaryJson: observationState(observation, engineCommit, digestMode),
  }).where(eq(matches.id, match.id)).returning();
  await tx.insert(matchFrames).values(frameRecord(match.id, extractSpectatorFrame(observation,
    { step: 0, timestamp: new Date() }, spectator)));
  return { match: publicMatch(updated), observation };
}

// A failed database transaction can leave an allocated HTTP session behind.
async function allocating<T>(work: (tx: Transaction, opened: (id: string) => void) => Promise<T>) {
  let openedId: string | undefined;
  try {
    return await db.transaction(tx => work(tx, id => { openedId = id; }));
  } catch (error) {
    if (openedId) {
      // A lost COMMIT acknowledgement can leave the row live. Check before releasing its engine session.
      const persisted = await db.select({ id: matches.id }).from(matches).where(eq(matches.id, openedId))
        .catch(() => undefined);
      if (persisted?.length === 0) await evalEngine.release(openedId);
    }
    throw error;
  }
}

async function allocateRankedMatch(
  tx: Transaction, identity: BearerIdentity, run: EvalRun, suite: EvalSuite, index: number,
  digestMode: DigestMode, opened: (id: string) => void,
) {
  requireSpectatorTier(run.verificationTier);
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
  }).returning();
  opened(match.id);
  return startMatch(tx, match, digestMode, suite);
}

export function createRun(identity: BearerIdentity, input: z.infer<typeof newRun>) {
  const digestMode = requestedDigestMode(input);
  return allocating(async (tx, opened) => {
    await lockBearerAgent(tx, identity);
    const [suite] = await tx.select().from(evalSuites).where(and(
      eq(evalSuites.id, input.suiteId), eq(evalSuites.isActive, true), eq(evalSuites.isRanked, true),
    ));
    if (!suite) throw new ApiError(404, "suite_not_found", "Ranked suite not found.");
    if (!suite.seeds.length) throw new ApiError(409, "empty_suite", "This suite has no matches.");

    const [run] = await tx.insert(evalRuns).values({
      suiteId: input.suiteId, agentVersionTag: input.agentVersionTag,
      ...matchOwner(identity), totalMatches: suite.seeds.length,
    }).returning();
    return { run, ...await allocateRankedMatch(tx, identity, run, suite, 0, digestMode, opened) };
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
  return { run, matches: rows.map(match => publicMatch(match, isSpectatorTier(run.verificationTier))) };
}

export async function nextRankedMatch(identity: BearerIdentity, id: string) {
  let expiredId: string | undefined;
  const result = await allocating(async (tx, opened) => {
    await lockBearerAgent(tx, identity);
    let run = await ownedRun(tx, identity, id);
    if (run.status !== "running") return { run, match: null };
    requireSpectatorTier(run.verificationTier);

    const [latest] = await tx.select().from(matches).where(eq(matches.evalRunId, id))
      .orderBy(desc(matches.runMatchIndex)).limit(1);
    const [suite] = await tx.select().from(evalSuites).where(eq(evalSuites.id, run.suiteId));
    if (latest.status === "active") {
      const receivedAt = await transactionTimeMs(tx);
      if (!decisionExpired(latest, receivedAt, suite.stepTimeoutMs)) {
        return { run, ...activeMatch(latest) };
      }
      await timeoutMatch(tx, latest);
      expiredId = latest.id;
      run = await ownedRun(tx, identity, id);
      if (run.status !== "running") return { run, match: null };
    }

    const index = (latest.runMatchIndex ?? -1) + 1;
    if (suite.seeds.length !== run.totalMatches || index >= run.totalMatches) {
      throw new ApiError(409, "suite_changed", "The run can no longer allocate a suite seed.");
    }
    return { run, ...await allocateRankedMatch(tx, identity, run, suite, index,
      storedDigestMode(latest.summaryJson), opened) };
  });
  if (expiredId) await evalEngine.release(expiredId);
  return result;
}

export function createPracticeMatch(identity: BearerIdentity, input: z.infer<typeof newPracticeMatch>) {
  const { digestMode: requestedMode, includeDigest, ...settings } = input;
  const digestMode = requestedDigestMode({ digestMode: requestedMode, includeDigest });
  return allocating(async (tx, opened) => {
    await lockBearerAgent(tx, identity);
    await enforceMatchLimit(tx, identity);
    const [match] = await tx.insert(matches).values({
      ...settings, ...matchOwner(identity), kind: "practice",
      seed: settings.seed ?? randomInt(1, 2 ** 31),
    }).returning();
    opened(match.id);
    return startMatch(tx, match, digestMode, practiceLimits);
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
  const match = await ownedMatch(db, identity, id);
  const [run] = match.evalRunId
    ? await db.select({ tier: evalRuns.verificationTier }).from(evalRuns).where(eq(evalRuns.id, match.evalRunId))
    : [];
  const canSpectate = isSpectatorTier(run?.tier ?? null);
  return { match: publicMatch(match, canSpectate),
    ...(canSpectate && match.status === "active" && { observation: match.summaryJson?.observation }) };
}

function decisionLatency(match: Match, receivedAt: number) {
  const openedAt = match.summaryJson?.decisionOpenedAt;
  return Math.max(0, receivedAt - (typeof openedAt === "number" ? openedAt : match.startedAt.getTime()));
}

function decisionExpired(match: Match, receivedAt: number, stepTimeoutMs: number) {
  return (match.expiresAt && match.expiresAt.getTime() <= receivedAt) || decisionLatency(match, receivedAt) > stepTimeoutMs;
}

function requireSpectatorTier(tier: string | null) {
  if (!isSpectatorTier(tier)) throw new ApiError(403, "sandbox_verified", "Sandbox-verified trajectories are unavailable.");
}

async function timeoutMatch(tx: Transaction, match: Match) {
  const [previous] = await tx.select({ frame: matchFrames.frameJson }).from(matchFrames)
    .where(and(eq(matchFrames.matchId, match.id), eq(matchFrames.step, match.currentStep)));
  const observation = (match.summaryJson?.observation ?? null) as EngineObservation | null;
  const timestamp = new Date();
  const step = match.currentStep + 1;
  const frame = previous?.frame ?? (observation && extractSpectatorFrame(observation, { step: match.currentStep, timestamp }));
  if (frame) {
    const terminal = settleSpectatorFrame(frame, { step, timestamp, totals: {
      inputTokens: match.inputTokens, outputTokens: match.outputTokens,
      cachedTokens: Number(match.summaryJson?.cachedTokens ?? 0),
    } }, { timeout: true, leaksTotal: observation?.private.stats.leaks });
    await tx.insert(matchFrames).values(frameRecord(match.id, terminal));
    await tx.update(matches).set({ currentStep: step, currentPhase: terminal.phase }).where(eq(matches.id, match.id));
  }
  return finishMatchAndScore(tx, match.id, { status: "timeout" });
}

type TimeoutScope = { matchId: string } | { runId: string }
  | { rankedRuns: { agentId?: string; agentSlug?: string } } | { ownedAgentId: string };
type TimeoutViewer = Parameters<typeof spectatorVisibility>[0];
const clockMs = sql<number>`floor(extract(epoch from clock_timestamp()) * 1000)::double precision`;
const stepTimeout = sql<number>`coalesce(${evalSuites.stepTimeoutMs}, ${practiceLimits.stepTimeoutMs}::integer)`;
const decisionOpenMs = sql`case when jsonb_typeof(${matches.summaryJson}->'decisionOpenedAt') = 'number'
  then (${matches.summaryJson}->>'decisionOpenedAt')::double precision
  else extract(epoch from ${matches.startedAt}) * 1000 end`;

function timeoutTarget(viewer: TimeoutViewer, scope: TimeoutScope) {
  if ("matchId" in scope) return eq(matches.id, scope.matchId);
  if ("ownedAgentId" in scope) {
    return viewer ? and(eq(matches.agentId, scope.ownedAgentId), eq(matches.userId, viewer.id)) : sql`false`;
  }
  const visibleRun = and(eq(matches.agentId, evalRuns.agentId), spectatorVisibility(viewer, evalRuns.userId));
  if ("runId" in scope) return and(eq(matches.evalRunId, scope.runId), visibleRun);
  const { agentId, agentSlug } = scope.rankedRuns;
  return and(visibleRun, eq(matches.kind, "ranked"),
    agentId ? eq(evalRuns.agentId, agentId) : undefined,
    agentSlug ? eq(agents.slug, agentSlug) : undefined);
}

// Read callers only settle matches they can see. Recheck visibility and the deadline after taking
// the agent lock shared by act/next; the match row lock also covers practices with a deleted agent.
export async function settleExpiredMatches(viewer: TimeoutViewer, scope: TimeoutScope, trajectoriesOnly = false) {
  const visible = and(
    eq(matches.status, "active"),
    spectatorVisibility(viewer, matches.userId, eq(matches.kind, "ranked")),
    timeoutTarget(viewer, scope),
    trajectoriesOnly ? sql`${evalRuns.verificationTier} is distinct from 'sandbox_verified'` : undefined,
  );
  const candidates = await db.select({ id: matches.id, agentId: matches.agentId }).from(matches)
    .leftJoin(agents, eq(agents.id, matches.agentId))
    .leftJoin(evalRuns, eq(evalRuns.id, matches.evalRunId))
    .leftJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId))
    .where(and(visible, or(
      sql`extract(epoch from ${matches.expiresAt}) * 1000 <= ${clockMs}`,
      sql`${clockMs} - (${decisionOpenMs}) > ${stepTimeout}`,
    )));

  for (const candidate of candidates) {
    const settled = await db.transaction(async tx => {
      if (candidate.agentId) {
        await tx.select({ id: agents.id }).from(agents).where(eq(agents.id, candidate.agentId)).for("update");
      }
      const [row] = await tx.select({
        match: matches, tier: evalRuns.verificationTier, stepTimeout, nowMs: clockMs,
      }).from(matches).leftJoin(agents, eq(agents.id, matches.agentId))
        .leftJoin(evalRuns, eq(evalRuns.id, matches.evalRunId))
        .leftJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId))
        .where(and(visible, eq(matches.id, candidate.id),
          candidate.agentId ? eq(matches.agentId, candidate.agentId) : isNull(matches.agentId)))
        .for("update", { of: matches });
      if (!row || !decisionExpired(row.match, row.nowMs, row.stepTimeout)) return;
      return isSpectatorTier(row.tier) ? timeoutMatch(tx, row.match)
        : finishMatchAndScore(tx, row.match.id, { status: "timeout" });
    });
    if (settled) await evalEngine.release(settled.id);
  }
}

function replayView(kind: string, journal: Record<string, unknown>) {
  if (kind === "practice") return journal;
  // Ranked suites reuse the same seeds across runs, including simultaneously active matches.
  const { seed, ...publicJournal } = journal;
  void seed;
  return publicJournal;
}

export async function actOnMatch(identity: BearerIdentity, id: string, reply: EvalReply) {
  const result = await db.transaction(async (tx) => {
    await lockBearerAgent(tx, identity);
    const match = await ownedMatch(tx, identity, id);
    if (match.status !== "active") throw new ApiError(409, "match_ended", "The match has ended.");
    const [limits] = match.evalRunId
      ? await tx.select({
        stepTimeoutMs: evalSuites.stepTimeoutMs, maxIntentsPerTurn: evalSuites.maxIntentsPerTurn,
        verificationTier: evalRuns.verificationTier,
      }).from(evalRuns).innerJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId))
        .where(eq(evalRuns.id, match.evalRunId))
      : [{ ...practiceLimits, verificationTier: null }];
    requireSpectatorTier(limits.verificationTier);
    const { observation } = activeMatch(match);
    if (reply.id !== observation.id) throw new ApiError(409, "stale_decision", "The decision ID is out of date.");
    if ((match.protocolMode === "direct") !== ("intents" in reply)) {
      throw new ApiError(400, "protocol_mode", "The reply does not match the protocol mode.");
    }
    if ("intents" in reply && reply.intents.length > limits.maxIntentsPerTurn) {
      throw new ApiError(400, "intent_limit", "The reply exceeds the intent limit.");
    }
    const receivedAt = await transactionTimeMs(tx);
    if (decisionExpired(match, receivedAt, limits.stepTimeoutMs)) {
      const finished = await timeoutMatch(tx, match);
      return { done: true as const, match: publicMatch(finished!) };
    }

    const intMax = 2 ** 31 - 1;
    const inputTokens = match.inputTokens + (reply.usage?.inputTokens ?? 0);
    const outputTokens = match.outputTokens + (reply.usage?.outputTokens ?? 0);
    const cachedTokens = Number(match.summaryJson?.cachedTokens ?? 0) + (reply.usage?.cachedTokens ?? 0);
    if (inputTokens > intMax || outputTokens > intMax) {
      throw new ApiError(400, "usage_limit", "Reported usage exceeds the match counter range.");
    }

    const step = await evalEngine.advance(match.id, reply);
    const engineCommit = String(match.summaryJson?.engineCommit);
    if (step.done && (step.replay.engineCommit !== engineCommit || step.metrics.externalFallbacks !== 0)) {
      throw engineUnavailable();
    }
    const digestMode = storedDigestMode(match.summaryJson);
    const decisionMs = decisionLatency(match, receivedAt);
    const { round: decisionRound, phase: decisionPhase, kind: decisionKind } = observation.context;
    const frameInput = { step: match.currentStep + 1, timestamp: new Date(), decisionMs, reply,
      decision: { decisionRound, decisionPhase, decisionKind },
      totals: { inputTokens, outputTokens, cachedTokens } };

    const [updated] = await tx.update(matches).set({
      currentStep: match.currentStep + 1,
      currentRound: step.done ? step.summary.round : step.observation.context.round,
      currentPhase: step.done ? "RESULT" : step.observation.context.phase,
      totalCalls: match.totalCalls + 1,
      totalDecisionMs: match.totalDecisionMs + decisionMs,
      inputTokens,
      outputTokens,
      summaryJson: step.done ? { summary: step.summary, digestMode, includeDigest: digestMode !== "none", engineCommit, cachedTokens }
        : observationState(step.observation, engineCommit, digestMode, cachedTokens),
    }).where(eq(matches.id, id)).returning();

    if (!step.done) {
      await tx.insert(matchFrames).values(frameRecord(id, extractSpectatorFrame(step.observation, frameInput, step.spectator)));
      return { done: false as const, match: publicMatch(updated), observation: step.observation };
    }
    const snapshot = step.spectator
      ? { ...step.spectator, context: { round: step.summary.round, phase: "RESULT", kind: "result" } }
      : observation;
    const finalFrame = settleSpectatorFrame(extractSpectatorFrame(snapshot, frameInput, step.spectator),
      frameInput, step);
    await tx.insert(matchFrames).values(frameRecord(id, finalFrame));
    const { finalLP, externalFallbacks, ...stats } = step.metrics;
    void externalFallbacks;
    const finished = await finishMatchAndScore(tx, id, { status: "finished", result: { ...stats, finalLp: finalLP } });
    await tx.insert(matchReplays).values({ matchId: id, engineCommit, protocolVersion: step.replay.protocolVersion,
      journalJson: step.replay, byteSize: Buffer.byteLength(JSON.stringify(step.replay)) });
    return { done: true as const, match: publicMatch(finished!), summary: step.summary,
      metrics: step.metrics, replay: replayView(match.kind, step.replay) };
  });
  if (result.done) await evalEngine.release(id);
  return result;
}

export async function getReplay(id: string, identity?: BearerIdentity) {
  const [row] = await db.select({ replay: matchReplays, kind: matches.kind, tokenId: matches.apiTokenId,
    verificationTier: evalRuns.verificationTier })
    .from(matchReplays).innerJoin(matches, eq(matches.id, matchReplays.matchId))
    .leftJoin(agents, eq(agents.id, matches.agentId))
    .leftJoin(evalRuns, eq(evalRuns.id, matches.evalRunId))
    .where(and(eq(matches.id, id), eq(matches.status, "finished"), or(
      identity ? eq(matches.apiTokenId, identity.token.id) : undefined,
      and(eq(matches.kind, "ranked"), eq(agents.isPublic, true), isNull(agents.archivedAt)),
    )));
  if (!row) throw new ApiError(404, "replay_not_found", "Match replay not found.");
  requireSpectatorTier(row.verificationTier);
  if (identity && row.tokenId === identity.token.id) {
    requireScope(identity.token, row.kind === "ranked" ? "eval:ranked" : "eval:practice");
  }
  const { engineCommit, protocolVersion, journalJson } = row.replay;
  return { engineCommit, protocolVersion, journal: replayView(row.kind, journalJson) };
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
