import { eq, sql } from "drizzle-orm";

import { db, getPool } from "../src/db";
import { evalRuns } from "../src/db/schema";
import { arenaScore } from "../src/lib/eval-scoring";

// Run with DATABASE_URL for the target database after deploying Arena Score.
async function main() {
  try {
    const counts = await db.transaction(async (tx) => {
      await tx.execute(sql`set local lock_timeout = '5s'`);
      await tx.execute(sql`lock table eval_runs, leaderboard_entries in exclusive mode`);

      const runs = await tx.select({
        id: evalRuns.id,
        compositeScore: evalRuns.compositeScore,
        winRate: evalRuns.winRate,
        avgBossDamageShare: evalRuns.avgBossDamageShare,
        avgRoundsPassed: evalRuns.avgRoundsPassed,
      }).from(evalRuns).where(eq(evalRuns.status, "completed"));
      let updatedRuns = 0;
      for (const run of runs) {
        const score = arenaScore(run.winRate ?? 0, run.avgBossDamageShare ?? 0, run.avgRoundsPassed ?? 0);
        if (score === run.compositeScore) continue;
        await tx.update(evalRuns).set({ compositeScore: score }).where(eq(evalRuns.id, run.id));
        updatedRuns++;
      }

      const entries = await tx.execute(sql`
        with best as (
          select distinct on (entry.id) entry.id as entry_id, run.*
          from leaderboard_entries entry
          join eval_runs run using (suite_id, agent_id, verification_tier)
          where run.status = 'completed'
          order by entry.id, run.composite_score desc, coalesce(run.win_rate, 0) desc,
            coalesce(run.avg_boss_damage_share, 0) desc, coalesce(run.avg_rounds_passed, 0) desc,
            (run.id = entry.best_run_id) desc, run.completed_at asc, run.id asc
        )
        update leaderboard_entries entry
        set best_run_id = best.id, composite_score = best.composite_score,
          win_rate = coalesce(best.win_rate, 0), avg_boss_damage_share = coalesce(best.avg_boss_damage_share, 0),
          avg_rounds_passed = coalesce(best.avg_rounds_passed, 0), avg_decision_ms = best.avg_decision_ms,
          updated_at = clock_timestamp()
        from best
        where entry.id = best.entry_id
          and (entry.best_run_id, entry.composite_score, entry.win_rate, entry.avg_boss_damage_share,
               entry.avg_rounds_passed, entry.avg_decision_ms)
            is distinct from
              (best.id, best.composite_score, coalesce(best.win_rate, 0), coalesce(best.avg_boss_damage_share, 0),
               coalesce(best.avg_rounds_passed, 0), best.avg_decision_ms)
      `);
      return { updatedRuns, updatedEntries: entries.rowCount };
    });
    console.log(counts);
  } finally {
    await getPool().end();
  }
}

void main();
