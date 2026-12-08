import "server-only";

import { and, count, countDistinct, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { connection } from "next/server";

import { db } from "@/db";
import { agents, apiTokens, evalRuns, evalSuites, leaderboardEntries, matches, users, type AgentCategory, type VerificationTier } from "@/db/schema";
import { getLeaderboard, listSuites, settleExpiredMatches } from "@/lib/evaluations";

export async function getPublicSuites() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return listSuites();
}

export async function getTelemetry() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const [suites, [ranked], [recent]] = await Promise.all([
    getPublicSuites(),
    db.select({ total: countDistinct(leaderboardEntries.agentId) }).from(leaderboardEntries)
      .innerJoin(agents, eq(agents.id, leaderboardEntries.agentId))
      .where(and(eq(agents.isPublic, true), isNull(agents.archivedAt))),
    db.select({ total: count() }).from(evalRuns)
      .where(and(eq(evalRuns.status, "completed"), gt(evalRuns.completedAt, sql`now() - interval '24 hours'`))),
  ]);
  return [suites.length, ranked.total, recent.total] as const;
}

export async function getPublicRanking(suiteId: string, category: AgentCategory | undefined, verificationTier: VerificationTier) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const entries = await getLeaderboard({ suiteId, category, verificationTier, limit: 100, offset: 0 });
  if (entries.length === 0) return [];
  const owners = await db.select({ id: agents.id, name: sql<string>`coalesce(${users.username}, ${users.name})` })
    .from(agents).innerJoin(users, eq(users.id, agents.userId))
    .where(inArray(agents.id, entries.map(({ agent }) => agent.id)));
  const nameByAgent = new Map(owners.map(({ id, name }) => [id, name]));
  return entries.map((entry) => ({ ...entry, owner: nameByAgent.get(entry.agent.id) }));
}

export async function getConsoleCounts(userId: string) {
  const [tokens, [runs]] = await Promise.all([
    db.select({ agentId: apiTokens.agentId, total: count() }).from(apiTokens)
      .innerJoin(agents, and(eq(agents.id, apiTokens.agentId), eq(agents.userId, userId), isNull(agents.archivedAt)))
      .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt), or(isNull(apiTokens.expiresAt), gt(apiTokens.expiresAt, sql`now()`))))
      .groupBy(apiTokens.agentId),
    db.select({ total: count() }).from(evalRuns).where(eq(evalRuns.userId, userId)),
  ]);
  return { tokenCounts: new Map(tokens.map(({ agentId, total }) => [agentId, total])), rankedRuns: runs.total };
}

export async function getRequestTime() {
  await connection();
  return Date.now();
}

export async function getRecentEvaluations(userId: string, agentId: string) {
  await settleExpiredMatches({ id: userId }, { ownedAgentId: agentId });
  const [runs, practices] = await Promise.all([
    db.select({ id: evalRuns.id, suite: evalSuites.name, status: evalRuns.status,
      completedMatches: evalRuns.completedMatches, totalMatches: evalRuns.totalMatches, startedAt: evalRuns.startedAt })
      .from(evalRuns).innerJoin(evalSuites, eq(evalSuites.id, evalRuns.suiteId))
      .where(and(eq(evalRuns.userId, userId), eq(evalRuns.agentId, agentId)))
      .orderBy(desc(evalRuns.startedAt), desc(evalRuns.id)).limit(6),
    db.select({ id: matches.id, status: matches.status, difficulty: matches.difficulty, victory: matches.victory,
      endReason: matches.endReason, gameMode: matches.gameMode, startedAt: matches.startedAt })
      .from(matches).where(and(eq(matches.userId, userId), eq(matches.agentId, agentId), eq(matches.kind, "practice")))
      .orderBy(desc(matches.startedAt), desc(matches.id)).limit(6),
  ]);
  return { runs, practices };
}
