import { and, asc, eq, ne, sql } from "drizzle-orm";

import { agents, evalRuns, leaderboardEntries, matches, type EvalRun, type Match } from "@/db/schema";
import type { Transaction } from "@/lib/api-tokens";
import type { MatchResult } from "@/lib/eval-engine";

type CompletedRun = EvalRun & {
  compositeScore: number;
  winRate: number;
  avgBossDamageShare: number;
  avgRoundsPassed: number;
};

export const maxArenaScore = 1000;

export function arenaScore(winRate: number, avgBossDamageShare: number, avgRoundsPassed: number) {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const points = clamp(winRate) * 600 + clamp(avgBossDamageShare) * 250 + clamp(avgRoundsPassed / 15) * 150;
  return Math.round(points * 100) / 100;
}

export async function upsertLeaderboardEntry(tx: Transaction, run: CompletedRun, category: string) {
  const { suiteId, agentId, verificationTier, compositeScore, winRate,
    avgBossDamageShare, avgRoundsPassed, avgDecisionMs } = run;
  const metrics = { bestRunId: run.id, category, compositeScore, winRate,
    avgBossDamageShare, avgRoundsPassed, avgDecisionMs, updatedAt: new Date() };

  await tx.insert(leaderboardEntries).values({ suiteId, agentId, verificationTier, ...metrics })
    .onConflictDoUpdate({
      target: [leaderboardEntries.suiteId, leaderboardEntries.agentId, leaderboardEntries.verificationTier],
      set: metrics,
      setWhere: sql`(${leaderboardEntries.compositeScore}, ${leaderboardEntries.winRate},
        ${leaderboardEntries.avgBossDamageShare}, ${leaderboardEntries.avgRoundsPassed})
        < (${compositeScore}, ${winRate}, ${avgBossDamageShare}, ${avgRoundsPassed})`,
    });
}

type TerminalMatch = { status: "finished"; result: MatchResult } | { status: "timeout"; result?: never };

// Evaluation callers hold the agent lock across match updates and run settlement.
export async function finishMatchAndScore(tx: Transaction, id: string, outcome: TerminalMatch) {
  const now = sql`clock_timestamp()`;
  const [match] = await tx.update(matches)
    .set({ ...outcome.result, status: outcome.status, finishedAt: now,
      ...(outcome.status === "timeout" ? { victory: false, endReason: "timeout" } : {}) })
    .where(and(eq(matches.id, id), eq(matches.status, "active"))).returning();
  if (!match || !match.evalRunId) return match;

  const [run] = await tx.select().from(evalRuns).where(eq(evalRuns.id, match.evalRunId)).for("update");
  if (run.status !== "running") return match;

  const completed = await tx.select().from(matches)
    .where(and(eq(matches.evalRunId, run.id), ne(matches.status, "active")))
    .orderBy(asc(matches.runMatchIndex));
  if (completed.some(({ status }) => status !== "finished" && status !== "timeout")) {
    await tx.update(evalRuns).set({ status: "aborted", completedAt: now }).where(eq(evalRuns.id, run.id));
    return match;
  }

  const count = completed.length;
  const sum = (value: (row: Match) => number | null) =>
    completed.reduce((total, row) => total + (value(row) ?? 0), 0);
  const average = (value: (row: Match) => number | null) => sum(value) / count;
  const calls = sum((row) => row.totalCalls);
  const winCount = sum((row) => Number(row.victory === true));
  const winRate = winCount / count;
  const avgBossDamageShare = average((row) => row.bossDamageShare);
  const avgRoundsPassed = average((row) => row.roundsPassed);

  const metrics = {
    completedMatches: count,
    winCount,
    winRate,
    avgBossDamageShare,
    avgRoundsPassed,
    avgFinalLp: average((row) => row.finalLp),
    avgLeaks: average((row) => row.leaksTotal),
    hiddenClearedCount: sum((row) => Number(row.hiddenCleared === true)),
    avgDecisionMs: calls ? sum((row) => row.totalDecisionMs) / calls : null,
    totalInputTokens: sum((row) => row.inputTokens),
    totalOutputTokens: sum((row) => row.outputTokens),
  };

  if (count < run.totalMatches) {
    await tx.update(evalRuns).set(metrics).where(eq(evalRuns.id, run.id));
    return match;
  }

  const compositeScore = arenaScore(winRate, avgBossDamageShare, avgRoundsPassed);
  await tx.update(evalRuns).set({ ...metrics, compositeScore, status: "completed", completedAt: now })
    .where(eq(evalRuns.id, run.id));

  const [agent] = await tx.select({ category: agents.category }).from(agents).where(eq(agents.id, run.agentId));
  await upsertLeaderboardEntry(tx, { ...run, ...metrics, compositeScore }, agent.category);
  return match;
}

export function leaderboardOrder() {
  return sql`${leaderboardEntries.compositeScore} desc, ${leaderboardEntries.winRate} desc,
    ${leaderboardEntries.avgBossDamageShare} desc, ${leaderboardEntries.avgRoundsPassed} desc,
    ${leaderboardEntries.id} asc`;
}
