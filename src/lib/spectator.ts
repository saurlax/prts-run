import "server-only";

import { and, asc, count, desc, eq, getTableColumns, gt, lt, max, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  agents, EVAL_RUN_STATUSES, evalRuns, evalSuites, leaderboardEntries, matchFrames, matches, users,
  type EvalRunStatus, type Match,
} from "@/db/schema";
import type { Transaction } from "@/lib/api-tokens";
import { ApiError, parseInput } from "@/lib/api-response";
import { settleExpiredMatches } from "@/lib/evaluations";
import { spectatorAccess, spectatorAgentSlug, spectatorAgentVisibility, spectatorVisibility } from "@/lib/spectator-access";
import { getSpectatorCatalog } from "@/lib/spectator-catalog";
import type { SpectatorBattle } from "@/lib/match-frames";
import { toMatchMetaView, toSpectatorFrameViews } from "@/lib/spectator-view";

type Viewer = Parameters<typeof spectatorAccess>[0];
const snapshot = { isolationLevel: "repeatable read", accessMode: "read only" } as const;

const integer = (min: number, max: number, fallback: number) =>
  z.string().regex(/^(?:0|-?[1-9][0-9]*)$/).transform(Number).pipe(z.number().int().min(min).max(max)).default(fallback);

export const spectatorRunsQuery = z.strictObject({
  agentId: z.uuid().optional(),
  agentSlug: spectatorAgentSlug.optional(),
  status: z.enum(EVAL_RUN_STATUSES).optional(),
  limit: integer(1, 100, 50),
  offset: integer(0, 100_000, 0),
});
export const spectatorFramesQuery = z.strictObject({
  afterStep: integer(-1, 2 ** 31 - 1, -1),
  limit: integer(1, 200, 200),
});
export const spectatorFramesRequest = spectatorFramesQuery.extend({ view: z.literal("1").optional() });

export function readSpectatorQuery<T>(request: Request, schema: z.ZodType<T>) {
  const query = new URL(request.url).searchParams;
  for (const key of new Set(query.keys())) {
    if (query.getAll(key).length > 1) throw new ApiError(400, "invalid_input", "Query parameters must be unique.");
  }
  return parseInput(schema, Object.fromEntries(query));
}

const { userId: runOwner, apiTokenId: runToken, ...runColumns } = getTableColumns(evalRuns);
const { userId: matchOwner, apiTokenId: matchToken, summaryJson, seed, ...matchColumns } = getTableColumns(matches);
void runToken;
void matchToken;

const agentColumns = {
  id: agents.id, name: agents.name, slug: agents.slug, category: agents.category,
  isPublic: agents.isPublic, archivedAt: agents.archivedAt,
};
const suiteColumns = {
  id: evalSuites.id, name: evalSuites.name, gameVersion: evalSuites.gameVersion, gameMode: evalSuites.gameMode,
  difficulty: evalSuites.difficulty, protocolMode: evalSuites.protocolMode, isRanked: evalSuites.isRanked,
};

function runRows(conn: typeof db | Transaction) {
  return conn.select({ run: runColumns, userId: runOwner, agent: agentColumns, suite: suiteColumns })
    .from(evalRuns).innerJoin(agents, eq(agents.id, evalRuns.agentId))
    .innerJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId));
}

type RunRow = Awaited<ReturnType<typeof runRows>>[number];
function runView(viewer: Viewer, { run, userId, agent, suite }: RunRow) {
  const { canSpectate, spectateReason } = spectatorAccess(viewer, {
    userId, agent, kind: "ranked", verificationTier: run.verificationTier,
  });
  return { ...run, agent, suite, canSpectate, spectateReason };
}

export async function listSpectatorRuns(viewer: Viewer, filters: z.infer<typeof spectatorRunsQuery>) {
  const { agentId, agentSlug, status, limit, offset } = filters;
  await settleExpiredMatches(viewer, { rankedRuns: { agentId, agentSlug } });
  const rows = await runRows(db).where(and(
    spectatorVisibility(viewer, runOwner),
    agentId ? eq(evalRuns.agentId, agentId) : undefined,
    agentSlug ? eq(agents.slug, agentSlug) : undefined,
    status ? eq(evalRuns.status, status) : undefined,
  )).orderBy(desc(evalRuns.startedAt), desc(evalRuns.id)).limit(limit + 1).offset(offset);
  const hasMore = rows.length > limit;
  return { runs: rows.slice(0, limit).map(row => runView(viewer, row)), limit, offset, hasMore,
    nextOffset: hasMore ? offset + limit : null };
}

export type SpectatorAgentOptions = { suiteId?: string; status?: EvalRunStatus; limit?: number; offset?: number };

export async function getSpectatorAgentBySlug(viewer: Viewer, slug: string, options: SpectatorAgentOptions = {}) {
  const { suiteId, status, limit = 20, offset = 0 } = options;
  const visibleAgent = spectatorAgentVisibility(viewer, slug);
  const [target] = await db.select({ id: agents.id, userId: agents.userId }).from(agents).where(visibleAgent);
  if (!target) throw new ApiError(404, "agent_not_found", "Agent not found.");

  await settleExpiredMatches(viewer, viewer?.id === target.userId
    ? { ownedAgentId: target.id } : { rankedRuns: { agentId: target.id } });

  return db.transaction(async tx => {
    const [profile] = await tx.select({
      agent: { ...agentColumns, description: agents.description, language: agents.language,
        modelName: agents.modelName, repoUrl: agents.repoUrl, createdAt: agents.createdAt,
        owner: sql<string>`coalesce(${users.username}, ${users.name})` },
      userId: agents.userId,
    }).from(agents).innerJoin(users, eq(users.id, agents.userId))
      .where(and(visibleAgent, eq(agents.id, target.id)));
    if (!profile) throw new ApiError(404, "agent_not_found", "Agent not found.");
    const { agent } = profile;
    const isOwner = viewer?.id === profile.userId;
    const visibleRun = and(eq(evalRuns.agentId, agent.id), spectatorVisibility(viewer, runOwner));
    const availableSuites = await tx.selectDistinct({
      id: evalSuites.id, name: evalSuites.name, difficulty: evalSuites.difficulty,
    }).from(evalRuns).innerJoin(agents, eq(agents.id, evalRuns.agentId))
      .innerJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId)).where(visibleRun)
      .orderBy(asc(evalSuites.name), asc(evalSuites.id));
    const selectedSuiteId = availableSuites.find(suite => suite.id === suiteId)?.id;
    const filtered = and(visibleRun, selectedSuiteId ? eq(evalRuns.suiteId, selectedSuiteId) : undefined,
      status ? eq(evalRuns.status, status) : undefined);
    const standings = await tx.select({
      id: leaderboardEntries.id, suiteId: leaderboardEntries.suiteId, suite: suiteColumns,
      bestRunId: leaderboardEntries.bestRunId, verificationTier: leaderboardEntries.verificationTier,
      compositeScore: leaderboardEntries.compositeScore, winRate: leaderboardEntries.winRate,
      avgBossDamageShare: leaderboardEntries.avgBossDamageShare, avgRoundsPassed: leaderboardEntries.avgRoundsPassed,
      avgDecisionMs: leaderboardEntries.avgDecisionMs, updatedAt: leaderboardEntries.updatedAt,
    }).from(leaderboardEntries).innerJoin(evalSuites, eq(evalSuites.id, leaderboardEntries.suiteId))
      .where(and(eq(leaderboardEntries.agentId, agent.id), eq(evalSuites.isActive, true)))
      .orderBy(asc(evalSuites.name), asc(evalSuites.id), asc(leaderboardEntries.verificationTier));
    const liveRows = await runRows(tx).where(and(visibleRun, eq(evalRuns.status, "running")))
      .orderBy(desc(evalRuns.startedAt), desc(evalRuns.id));
    const rows = await runRows(tx).where(filtered).orderBy(desc(evalRuns.startedAt), desc(evalRuns.id)).limit(limit).offset(offset);
    const [{ totalRuns }] = await tx.select({ totalRuns: count() }).from(evalRuns)
      .innerJoin(agents, eq(agents.id, evalRuns.agentId)).where(filtered);
    const practices = isOwner ? await tx.select({
      id: matches.id, status: matches.status, difficulty: matches.difficulty, gameMode: matches.gameMode,
      victory: matches.victory, endReason: matches.endReason, roundsPassed: matches.roundsPassed, startedAt: matches.startedAt,
    }).from(matches).where(and(eq(matches.agentId, agent.id), eq(matches.userId, profile.userId), eq(matches.kind, "practice")))
      .orderBy(desc(matches.startedAt), desc(matches.id)).limit(12) : [];
    return { agent, isOwner, standings, availableSuites, selectedSuiteId, liveRuns: liveRows.map(row => runView(viewer, row)),
      runs: rows.map(row => runView(viewer, row)), practices, limit, offset, totalRuns, hasMore: offset + rows.length < totalRuns };
  }, snapshot);
}

function matchView(match: Omit<Match, "userId" | "apiTokenId" | "summaryJson" | "seed">, canSpectate: boolean) {
  return { ...match, currentStep: canSpectate ? match.currentStep : null,
    currentRound: canSpectate ? match.currentRound : null, currentPhase: canSpectate ? match.currentPhase : null };
}

export async function getSpectatorRun(viewer: Viewer, id: string) {
  await settleExpiredMatches(viewer, { runId: id });
  return db.transaction(async tx => {
    const [row] = await runRows(tx).where(and(eq(evalRuns.id, id), spectatorVisibility(viewer, runOwner)));
    if (!row) throw new ApiError(404, "run_not_found", "Evaluation run not found.");
    const run = runView(viewer, row);
    const childMatches = await tx.select(matchColumns).from(matches).leftJoin(agents, eq(agents.id, matches.agentId))
      .where(and(eq(matches.evalRunId, id), spectatorVisibility(viewer, matchOwner, eq(matches.kind, "ranked"))))
      .orderBy(asc(matches.runMatchIndex));
    return { run, matches: childMatches.map(match => matchView(match, run.canSpectate)) };
  }, snapshot);
}

async function visibleMatch(tx: Transaction, viewer: Viewer, id: string) {
  const [row] = await tx.select({
    match: matchColumns,
    seed,
    userId: matchOwner,
    agent: agentColumns,
    run: { id: evalRuns.id, suiteId: evalRuns.suiteId, status: evalRuns.status,
      verificationTier: evalRuns.verificationTier, totalMatches: evalRuns.totalMatches, completedMatches: evalRuns.completedMatches },
    suite: suiteColumns,
  }).from(matches).leftJoin(agents, eq(agents.id, matches.agentId))
    .leftJoin(evalRuns, eq(evalRuns.id, matches.evalRunId))
    .leftJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId)).where(eq(matches.id, id));
  if (!row) throw new ApiError(404, "match_not_found", "Match not found.");
  const access = spectatorAccess(viewer, { userId: row.userId, agent: row.agent,
    kind: row.match.kind, verificationTier: row.run?.verificationTier ?? null });
  if (!access.visible) throw new ApiError(404, "match_not_found", "Match not found.");
  return { ...row, access };
}

function matchDetail(row: Awaited<ReturnType<typeof visibleMatch>>) {
  const { canSpectate, canSeeSeed, spectateReason } = row.access;
  return { match: { ...matchView(row.match, canSpectate), ...(canSeeSeed ? { seed: row.seed } : {}) },
    agent: row.agent, run: row.run, suite: row.suite, canSpectate, spectateReason };
}

export async function getSpectatorMatch(viewer: Viewer, id: string) {
  await settleExpiredMatches(viewer, { matchId: id });
  const data = await db.transaction(async tx => {
    const detail = matchDetail(await visibleMatch(tx, viewer, id));
    if (!detail.canSpectate) return { ...detail, frameCount: 0, latestStep: null, stageId: null };

    const [{ frameCount, latestStep }] = await tx.select({ frameCount: count(), latestStep: max(matchFrames.step) })
      .from(matchFrames).where(eq(matchFrames.matchId, id));
    const [stage] = latestStep === null
      ? await tx.select({
        id: sql<string | null>`coalesce(${summaryJson} #>> '{summary,stageId}', ${summaryJson} #>> '{observation,public,stageId}')`,
      }).from(matches).where(eq(matches.id, id))
      : await tx.select({ id: sql<string | null>`${matchFrames.frameJson}->>'stageId'` }).from(matchFrames)
        .where(and(eq(matchFrames.matchId, id), eq(matchFrames.step, latestStep)));
    return { ...detail, frameCount, latestStep, stageId: stage?.id ?? null };
  }, snapshot);
  const { match, stageId, ...detail } = data;
  const catalog = data.canSpectate
    ? await getSpectatorCatalog(match.gameVersion, match.gameMode, match.difficulty, stageId)
    : { catalog: null, boardLayout: null };
  return { ...detail, match, hasFrames: data.frameCount > 0, ...catalog };
}

type FrameCursor = z.infer<typeof spectatorFramesQuery>;

async function readFrames(tx: Transaction, viewer: Viewer, id: string, { afterStep, limit }: FrameCursor) {
  const row = await visibleMatch(tx, viewer, id);
  if (!row.access.canSpectate) throw new ApiError(403, "sandbox_verified", "Sandbox-verified trajectories are unavailable.");
  const rows = await tx.select({ frame: matchFrames.frameJson }).from(matchFrames)
    .where(and(eq(matchFrames.matchId, id), gt(matchFrames.step, afterStep)))
    .orderBy(asc(matchFrames.step)).limit(limit + 1);
  const frames = rows.slice(0, limit).map(({ frame }) => frame);
  return { row, page: { frames, matchStatus: row.match.status, currentStep: row.match.currentStep,
    hasMore: rows.length > limit, nextAfterStep: frames.at(-1)?.step ?? afterStep } };
}

export async function getSpectatorFrames(viewer: Viewer, id: string, cursor: FrameCursor) {
  await settleExpiredMatches(viewer, { matchId: id }, true);
  return db.transaction(async tx => (await readFrames(tx, viewer, id, cursor)).page, snapshot);
}

export async function getSpectatorFrameViewPage(viewer: Viewer, id: string, cursor: FrameCursor) {
  await settleExpiredMatches(viewer, { matchId: id }, true);
  const { row, page, frameCount, previousBattle } = await db.transaction(async tx => {
    const result = await readFrames(tx, viewer, id, cursor);
    const [{ frameCount }] = await tx.select({ frameCount: count() }).from(matchFrames).where(eq(matchFrames.matchId, id));
    const first = result.page.frames[0];
    const [previous] = first && !first.lastBattle && cursor.afterStep >= 0
      ? await tx.select({ battle: sql<SpectatorBattle>`${matchFrames.frameJson}->'lastBattle'` }).from(matchFrames)
        .where(and(eq(matchFrames.matchId, id), lt(matchFrames.step, first.step),
          sql`${matchFrames.frameJson}->'lastBattle' <> 'null'::jsonb`)).orderBy(desc(matchFrames.step)).limit(1)
      : [];
    return { ...result, frameCount, previousBattle: previous?.battle };
  }, snapshot);
  const { match } = row;
  const assets = await Promise.all([...new Set(page.frames.map(frame => frame.stageId))].map(
    stageId => getSpectatorCatalog(match.gameVersion, match.gameMode, match.difficulty, stageId),
  ));
  const layouts = new Map(assets.map(({ boardLayout }) => [boardLayout.stageId, boardLayout]));
  const frames = toSpectatorFrameViews(page.frames, assets[0]?.catalog ?? null, layouts, previousBattle);
  const last = page.frames.at(-1);
  const terminalMeta = !page.hasMore && match.status !== "active"
    ? toMatchMetaView({ ...matchDetail(row), frameCount, hasFrames: frameCount > 0,
      boardLayout: last ? layouts.get(last.stageId) ?? null : null }, last)
    : null;
  return { ...page, frames, frameCount, terminalMeta };
}

export type SpectatorRunList = Awaited<ReturnType<typeof listSpectatorRuns>>;
export type SpectatorAgentDetail = Awaited<ReturnType<typeof getSpectatorAgentBySlug>>;
export type SpectatorRunDetail = Awaited<ReturnType<typeof getSpectatorRun>>;
export type SpectatorMatchDetail = Awaited<ReturnType<typeof getSpectatorMatch>>;
export type SpectatorFramePage = Awaited<ReturnType<typeof getSpectatorFrames>>;
export type SpectatorFrameViewPage = Awaited<ReturnType<typeof getSpectatorFrameViewPage>>;
