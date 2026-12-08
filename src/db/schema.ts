import { desc, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { SpectatorFrame } from "@/lib/match-frames";

export const AGENT_CATEGORIES = ["algorithm", "rl", "llm", "hybrid"] as const;
export type AgentCategory = (typeof AGENT_CATEGORIES)[number];

export const API_TOKEN_SCOPES = [
  "eval:practice",
  "eval:ranked",
  "replay:read",
  "sandbox:submit",
] as const;
export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];

export const VERIFICATION_TIERS = [
  "api_self_reported",
  "sandbox_verified",
] as const;
export type VerificationTier = (typeof VERIFICATION_TIERS)[number];

export const EVAL_RUN_STATUSES = [
  "queued",
  "running",
  "completed",
  "aborted",
  "expired",
] as const;
export type EvalRunStatus = (typeof EVAL_RUN_STATUSES)[number];

export const MATCH_STATUSES = [
  "active",
  "finished",
  "timeout",
  "aborted",
  "error",
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_KINDS = ["practice", "ranked"] as const;
export type MatchKind = (typeof MATCH_KINDS)[number];

export const GAME_MODES = ["solo", "coop"] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const DIFFICULTIES = ["FUNNY", "NORMAL", "HARD", "ABYSS"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const PROTOCOL_MODES = ["direct", "plan"] as const;
export type ProtocolMode = (typeof PROTOCOL_MODES)[number];

// ============================================================================
// 1. Auth & Identity (Better Auth Compatible)
// ============================================================================

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").unique(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("accounts_provider_account_uidx").on(
      table.providerId,
      table.accountId
    ),
    index("accounts_user_id_idx").on(table.userId),
  ]
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("verifications_identifier_idx").on(table.identifier)]
);

// ============================================================================
// 2. Agents & API Tokens
// ============================================================================

export const agents = pgTable(
  "agents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category").notNull(),
    language: text("language"),
    modelName: text("model_name"),
    repoUrl: text("repo_url"),
    isPublic: boolean("is_public").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("agents_user_id_idx").on(table.userId),
    index("agents_category_public_idx").on(table.category, table.isPublic),
  ]
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    scopes: text("scopes")
      .array()
      .notNull()
      .default(sql`ARRAY['eval:practice','eval:ranked']::text[]`),
    rateLimitRpm: integer("rate_limit_rpm").notNull().default(120),
    maxConcurrentMatches: integer("max_concurrent_matches")
      .notNull()
      .default(2),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("api_tokens_user_revoked_idx").on(table.userId, table.revokedAt),
    index("api_tokens_agent_revoked_idx").on(table.agentId, table.revokedAt),
  ]
);

// ============================================================================
// 3. Benchmark Suites, Eval Runs & Matches
// ============================================================================

export const evalSuites = pgTable("eval_suites", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  gameVersion: text("game_version").notNull(),
  gameMode: text("game_mode").notNull(),
  difficulty: text("difficulty").notNull(),
  protocolMode: text("protocol_mode").notNull().default("direct"),
  seeds: integer("seeds").array().notNull(),
  stepTimeoutMs: integer("step_timeout_ms").notNull().default(30000),
  matchTimeoutMs: integer("match_timeout_ms").notNull().default(300000),
  maxIntentsPerTurn: integer("max_intents_per_turn").notNull().default(64),
  isRanked: boolean("is_ranked").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const evalRuns = pgTable(
  "eval_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    suiteId: text("suite_id")
      .notNull()
      .references(() => evalSuites.id),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    apiTokenId: uuid("api_token_id").references(() => apiTokens.id, {
      onDelete: "set null",
    }),
    verificationTier: text("verification_tier")
      .notNull()
      .default("api_self_reported"),
    agentVersionTag: text("agent_version_tag"),
    status: text("status").notNull().default("running"),
    totalMatches: integer("total_matches").notNull(),
    completedMatches: integer("completed_matches").notNull().default(0),
    winCount: integer("win_count").notNull().default(0),
    winRate: doublePrecision("win_rate"),
    avgRoundsPassed: doublePrecision("avg_rounds_passed"),
    avgBossDamageShare: doublePrecision("avg_boss_damage_share"),
    avgFinalLp: doublePrecision("avg_final_lp"),
    avgLeaks: doublePrecision("avg_leaks"),
    hiddenClearedCount: integer("hidden_cleared_count").notNull().default(0),
    avgDecisionMs: doublePrecision("avg_decision_ms"),
    totalInputTokens: bigint("total_input_tokens", { mode: "number" })
      .notNull()
      .default(0),
    totalOutputTokens: bigint("total_output_tokens", { mode: "number" })
      .notNull()
      .default(0),
    compositeScore: doublePrecision("composite_score"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("eval_runs_suite_status_score_idx").on(
      table.suiteId,
      table.status,
      desc(table.compositeScore)
    ),
    index("eval_runs_agent_suite_started_idx").on(
      table.agentId,
      table.suiteId,
      desc(table.startedAt)
    ),
    index("eval_runs_user_status_idx").on(table.userId, table.status),
  ]
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    evalRunId: uuid("eval_run_id").references(() => evalRuns.id, {
      onDelete: "cascade",
    }),
    runMatchIndex: integer("run_match_index"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id").references(() => agents.id, {
      onDelete: "set null",
    }),
    apiTokenId: uuid("api_token_id").references(() => apiTokens.id, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(),
    gameVersion: text("game_version").notNull(),
    gameMode: text("game_mode").notNull(),
    difficulty: text("difficulty").notNull(),
    protocolMode: text("protocol_mode").notNull().default("direct"),
    seed: integer("seed").notNull(),
    status: text("status").notNull().default("active"),
    currentStep: integer("current_step").notNull().default(0),
    currentRound: integer("current_round").notNull().default(0),
    currentPhase: text("current_phase"),
    victory: boolean("victory"),
    roundsPassed: integer("rounds_passed"),
    finalLp: integer("final_lp"),
    bossDamage: doublePrecision("boss_damage"),
    bossPoolMax: doublePrecision("boss_pool_max"),
    bossDamageShare: doublePrecision("boss_damage_share"),
    leaksTotal: integer("leaks_total"),
    hiddenReached: boolean("hidden_reached"),
    hiddenCleared: boolean("hidden_cleared"),
    endReason: text("end_reason"),
    totalCalls: integer("total_calls").notNull().default(0),
    totalDecisionMs: integer("total_decision_ms").notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    summaryJson: jsonb("summary_json").$type<Record<string, unknown>>(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("matches_eval_run_index_uidx")
      .on(table.evalRunId, table.runMatchIndex)
      .where(sql`${table.evalRunId} IS NOT NULL`),
    index("matches_user_status_idx").on(table.userId, table.status),
    index("matches_status_expires_idx").on(table.status, table.expiresAt),
  ]
);

export const matchFrames = pgTable("match_frames", {
  matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  step: integer("step").notNull(),
  round: integer("round").notNull(),
  phase: text("phase").notNull(),
  decisionMs: integer("decision_ms"),
  frameJson: jsonb("frame_json").$type<SpectatorFrame>().notNull(),
  byteSize: integer("byte_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.matchId, table.step] })]);

export const matchReplays = pgTable("match_replays", {
  matchId: uuid("match_id")
    .primaryKey()
    .references(() => matches.id, { onDelete: "cascade" }),
  engineCommit: text("engine_commit").notNull(),
  protocolVersion: text("protocol_version").notNull().default("sp-ai/1"),
  journalJson: jsonb("journal_json")
    .$type<Record<string, unknown>>()
    .notNull(),
  byteSize: integer("byte_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ============================================================================
// 4. Leaderboard Read Model
// ============================================================================

export const leaderboardEntries = pgTable(
  "leaderboard_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    suiteId: text("suite_id")
      .notNull()
      .references(() => evalSuites.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    bestRunId: uuid("best_run_id")
      .notNull()
      .references(() => evalRuns.id, { onDelete: "cascade" }),
    verificationTier: text("verification_tier").notNull(),
    category: text("category").notNull(),
    compositeScore: doublePrecision("composite_score").notNull(),
    winRate: doublePrecision("win_rate").notNull(),
    avgBossDamageShare: doublePrecision("avg_boss_damage_share").notNull(),
    avgRoundsPassed: doublePrecision("avg_rounds_passed").notNull(),
    avgDecisionMs: doublePrecision("avg_decision_ms"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("leaderboard_suite_agent_tier_uidx").on(
      table.suiteId,
      table.agentId,
      table.verificationTier
    ),
    index("leaderboard_rank_idx").on(
      table.suiteId,
      table.verificationTier,
      table.category,
      desc(table.compositeScore)
    ),
  ]
);

export type User = typeof users.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type ApiToken = typeof apiTokens.$inferSelect;
export type EvalSuite = typeof evalSuites.$inferSelect;
export type EvalRun = typeof evalRuns.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type MatchFrame = typeof matchFrames.$inferSelect;
export type MatchReplay = typeof matchReplays.$inferSelect;
export type LeaderboardEntry = typeof leaderboardEntries.$inferSelect;
