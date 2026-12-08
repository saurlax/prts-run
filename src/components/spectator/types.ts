// View models for the evaluation spectator UI (GitHub issue #12).
//
// These are plain, serializable shapes produced by the server (src/lib/** → page) and consumed by
// src/components/spectator/**. They intentionally mirror the engine's observation vocabulary
// (engine/stronghold-protocol: PlayerState.privateView, aiDigest geometry, externalAI battleReport) but carry
// display-ready names so the UI never needs game data tables. Dates are ISO strings so the shapes cross the
// server/client boundary unchanged.
//
// Coordinates use the engine's board grid: row 0 is the BOTTOM of the stage, so the board renders the highest
// row at the top. A normal field is rows 9–12, cols 0–10; the own deploy region is rows 9–12, cols 2–10.

export type Direction = "UP" | "RIGHT" | "DOWN" | "LEFT";

/** Engine phase code (shared/constants.js PHASE). Unknown codes render verbatim. */
export type PhaseCode =
  | "LOBBY" | "INFO_CHECK" | "BAND_DRAFT" | "CUSTOM_CHECK" | "BATTLE_CHECK" | "ROUND_START" | "SP_DRAFT"
  | "PREP" | "COMBAT" | "UNITE" | "SETTLE" | "FINAL_ASSAULT" | "HIDDEN_CORE" | "RESULT"
  | (string & {});

export type VerificationTier = "api_self_reported" | "sandbox_verified" | (string & {});

/**
 * What the viewer may see of a match's trajectory. Decided by the server (authorization + data availability),
 * never inferred by the UI.
 * - `LIVE`: match is running and frames are readable; the UI follows the newest frame.
 * - `REPLAY`: match finished and frames are readable.
 * - `SANDBOX_LOCKED`: sandbox-verified run; only summary metrics are public.
 * - `LEGACY_NO_FRAMES`: finished before frame capture existed; summary + optional action log only.
 */
export type SpectatorAccess = "LIVE" | "REPLAY" | "SANDBOX_LOCKED" | "LEGACY_NO_FRAMES";

export type MatchOutcome = "WIN" | "LOSS" | "TIMEOUT" | "ABORTED" | "ERROR";

/** Cell state in a run's match matrix. */
export type RunMatchStatus = "QUEUED" | "LIVE" | MatchOutcome;

export type AgentRefView = {
  name: string;
  slug: string;
  /** GitHub login / username of the owner, without "@". */
  owner?: string | null;
  category?: string | null;
};

export type SuiteRefView = {
  id: string;
  name: string;
  /** NORMAL | HARD | ABYSS … rendered as a roman tier when known. */
  difficulty: string;
  gameVersion?: string | null;
};

// ---------------------------------------------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------------------------------------------

/**
 * Terrain of a single tile.
 * - `ground`: low tile (melee lane / floor)   - `high`: high ground (ranged platform, hazard-taped edge)
 * - `road`: enemy route tile                  - `spawn`: enemy entrance (red wire cube)
 * - `goal`: protection point (signal cube)    - `blocked`: wall / crate / forbidden
 * - `water`: deep water (not deployable unless a platform is active)
 */
export type TileTerrain = "ground" | "high" | "road" | "spawn" | "goal" | "blocked" | "water";

/** Deploy legality of a tile for the observed player (engine deployMap: 'melee' | 'ranged'). */
export type DeployClass = "melee" | "ranged";

export type BoardTileView = {
  row: number;
  col: number;
  terrain: TileTerrain;
  /** Absent → not deployable. */
  deploy?: DeployClass | null;
  /** Optional short label (e.g. gate name "A"), drawn small in the tile corner. */
  label?: string | null;
};

export type BoardGeometryView = {
  /** Inclusive row range [min, max] of the rendered window (engine rows; max is drawn at the top). */
  rows: [number, number];
  /** Inclusive column range [min, max]. */
  cols: [number, number];
  /** Tiles inside the window. Missing tiles render as `ground`. */
  tiles: BoardTileView[];
  /** Enemy routes as ordered [row, col] waypoints (spawn → goal). Drawn as flowing signal dashes. */
  routes?: Array<Array<[number, number]>>;
};

export type EquipmentView = { uid?: string; id: string; name: string };

export type PieceKind = "chess" | "token" | "item";

/** A piece anywhere (board, hand, temp). */
export type PieceView = {
  uid: string;
  kind: PieceKind;
  id: string;
  /** Display name (zh). */
  name: string;
  /** 1–2 glyph label for the chip; defaults to the first 2 characters of `name`. */
  shortName?: string | null;
  /** Cost tier 1–6 (rendered Ⅰ–Ⅵ). */
  tier?: number | null;
  /** Elite (engine `golden`) piece. */
  elite?: boolean;
  /** Equipped items (chess only). */
  items?: EquipmentView[];
  /** Summon stack count (token only). */
  count?: number;
  /** Owner chess uid of a summon (token only). */
  ownerUid?: string | null;
  /** Fielded as a stand-in operator (补位). */
  standIn?: boolean;
  /** Free-form detail lines for the inspector (class, skill, module …). */
  details?: string[];
};

export type BoardUnitView = PieceView & {
  kind: "chess" | "token";
  row: number;
  col: number;
  dir: Direction;
};

export type ShopSlotView = {
  /** Slot index in the shop row. */
  index: number;
  kind: "chess" | "item";
  id: string;
  name: string;
  tier?: number | null;
  elite?: boolean;
  price: number;
  sold?: boolean;
  frozen?: boolean;
};

export type ShopView = {
  level: number;
  maxLevel?: number | null;
  upgradePrice?: number | null;
  refreshPrice?: number | null;
  /** Whole-shop freeze (engine `shop.frozen`). */
  frozen?: boolean;
  /** `null` entries are empty slots. */
  slots: Array<ShopSlotView | null>;
};

export type BondStatusView = {
  id: string;
  name: string;
  /** Current member count. */
  count: number;
  /** Activation thresholds, ascending (e.g. [3, 6]). */
  thresholds: number[];
  active?: boolean;
  tier?: number;
  /** Disabled this match (本局禁用). */
  off?: boolean;
};

// ---------------------------------------------------------------------------------------------------------------
// Battle report (externalAI battleReport)
// ---------------------------------------------------------------------------------------------------------------

export type BattleLeakView = {
  enemyKey: string;
  name: string;
  /** Enemies that reached the goal. */
  count: number;
  /** Of which cost LP. */
  counted: number;
  gates?: string[];
};

export type BattleUnitStatView = {
  uid?: string | null;
  id: string;
  name: string;
  kind: "chess" | "token" | (string & {});
  dmg: number;
  kills: number;
  taken: number;
  heal: number;
};

export type BattleReportView = {
  round: number;
  boss?: boolean;
  /** LP after the battle. */
  lp: number;
  lpLoss: number;
  killed: number;
  total: number;
  leaks: BattleLeakView[];
  /** Sorted by damage, descending (engine caps at 24). */
  units: BattleUnitStatView[];
};

// ---------------------------------------------------------------------------------------------------------------
// Steps & frames
// ---------------------------------------------------------------------------------------------------------------

export type IntentStatus = "ok" | "rejected" | "pending";

export type IntentView = {
  /** Engine intent type, e.g. "g.buy", "g.move", "g.ready". */
  type: string;
  /** Human summary, e.g. "购买 3 号位 · 能天使 (4)". */
  label: string;
  status: IntentStatus;
  /** Rejection code / detail (e.g. STALE_ACTION). */
  detail?: string | null;
  /** Board tiles this intent touched, highlighted on the board while the step is current. */
  tiles?: Array<[number, number]>;
};

/** One agent decision (one step of the sp-ai protocol). */
export type StepActionView = {
  step: number;
  round: number;
  phase: PhaseCode;
  kind?: string;
  at?: string | null;
  decisionMs?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  intents: IntentView[];
  /** plan-mode summary (bonds / buy / keep / sell), already condensed to one line. */
  plan?: string | null;
  /** Agent note, truncated by the server. */
  note?: string | null;
};

export type BossStatusView = {
  name?: string | null;
  /** Remaining HP ratio 0–1 of the shared pool. */
  hpRatio?: number | null;
  /** This agent's damage share 0–1. */
  damageShare?: number | null;
};

/** Full observable state after a step. Frames are ordered by `step` (0-based, gap-free within a match). */
export type SpectatorFrameView = {
  step: number;
  round: number;
  phase: PhaseCode;
  at?: string | null;
  lp: number;
  maxLp?: number | null;
  funds: number;
  outcome?: MatchOutcome;
  boss?: BossStatusView | null;
  /** Overrides MatchMetaView.board when terrain changes (机变 cards, boss field). */
  geometry?: BoardGeometryView | null;
  units: BoardUnitView[];
  /** Hand (备战席), engine HAND_SIZE = 10; `null` = empty slot. */
  hand: Array<PieceView | null>;
  /** Temp / equipment rack, engine TEMP_SIZE = 5; `null` = empty slot. */
  temp: Array<PieceView | null>;
  shop?: ShopView | null;
  bonds: BondStatusView[];
  deployCount?: number | null;
  deployCap?: number | null;
  /** Most recent battle report as of this frame (carried forward until the next battle). */
  lastBattle?: BattleReportView | null;
  /** The decision that produced this frame; `null` for engine-driven frames (battle resolution, round start). */
  action?: StepActionView | null;
};

// ---------------------------------------------------------------------------------------------------------------
// Match & run
// ---------------------------------------------------------------------------------------------------------------

export type MatchSummaryView = {
  roundsPassed?: number | null;
  finalLp?: number | null;
  bossDamageShare?: number | null;
  leaksTotal?: number | null;
  hiddenCleared?: boolean | null;
  totalCalls?: number | null;
  totalDecisionMs?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  endReason?: string | null;
};

export type MatchMetaView = {
  id: string;
  access: SpectatorAccess;
  agent: AgentRefView;
  suite?: SuiteRefView | null;
  /** Parent ranked run, if any (links back to /runs/[id]). */
  runId?: string | null;
  /** 0-based index inside the run. */
  runMatchIndex?: number | null;
  runTotalMatches?: number | null;
  /** "ranked" | "practice" … */
  kind: string;
  verificationTier: VerificationTier;
  seed?: number;
  gameMode: string;
  difficulty: string;
  outcome?: MatchOutcome | null;
  startedAt: string;
  finishedAt?: string | null;
  /** Total frames known to the server (may exceed the frames loaded so far). */
  frameCount: number;
  /** Max LP, used to scale the LP readout (default 30 when unknown). */
  maxLp?: number | null;
  /** Default board window; frames may override it. */
  board?: BoardGeometryView | null;
  summary: MatchSummaryView;
  /** Legacy matches: action log reconstructed from the replay journal, if any. */
  legacyActions?: StepActionView[] | null;
};

export type RunMatchSummaryView = {
  id: string;
  /** 0-based index inside the run. */
  index: number;
  status: RunMatchStatus;
  currentRound?: number | null;
  roundsPassed?: number | null;
  finalLp?: number | null;
  bossDamageShare?: number | null;
  /** Whether /matches/[id] shows a trajectory (false for sandbox runs, queued matches). */
  spectatable: boolean;
};

export type RunStatus = "queued" | "running" | "completed" | "failed" | "aborted" | "expired" | "cancelled" | (string & {});

export type RunDetailView = {
  id: string;
  suite: SuiteRefView;
  agent: AgentRefView;
  agentVersionTag?: string | null;
  verificationTier: VerificationTier;
  status: RunStatus;
  totalMatches: number;
  completedMatches: number;
  winCount: number;
  winRate?: number | null;
  avgRoundsPassed?: number | null;
  avgBossDamageShare?: number | null;
  avgFinalLp?: number | null;
  avgLeaks?: number | null;
  avgDecisionMs?: number | null;
  totalInputTokens: number;
  totalOutputTokens: number;
  compositeScore?: number | null;
  startedAt: string;
  completedAt?: string | null;
  /** Ordered by index; length should equal totalMatches (queued matches included). */
  matches: RunMatchSummaryView[];
};

/** Mode shown by the spectator chrome. */
export type PlaybackMode = "LIVE" | "REPLAY";

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;

// ---------------------------------------------------------------------------------------------------------------
// Agent detail (/agents/[slug])
// ---------------------------------------------------------------------------------------------------------------

export type AgentProfileView = AgentRefView & {
  id: string;
  description?: string | null;
  language?: string | null;
  modelName?: string | null;
  repoUrl?: string | null;
  isPublic: boolean;
  archivedAt?: string | null;
  createdAt?: string | null;
};

export type AgentSuiteStandingView = {
  id: string;
  suite: SuiteRefView;
  bestRunId: string;
  verificationTier: VerificationTier;
  compositeScore: number;
  winRate: number;
  avgBossDamageShare: number;
  avgRoundsPassed: number;
  avgDecisionMs?: number | null;
  updatedAt: string;
};

export type AgentRunItemView = {
  id: string;
  suite: SuiteRefView;
  agentVersionTag?: string | null;
  verificationTier: VerificationTier;
  status: RunStatus;
  totalMatches: number;
  completedMatches: number;
  winCount: number;
  winRate?: number | null;
  avgRoundsPassed?: number | null;
  avgBossDamageShare?: number | null;
  avgDecisionMs?: number | null;
  compositeScore?: number | null;
  startedAt: string;
  completedAt?: string | null;
  /** Whether individual matches in this run can be spectated (false for sandbox_verified). */
  canSpectate?: boolean;
};

export type AgentPracticeItemView = {
  id: string;
  gameMode: string;
  difficulty: string;
  status: Exclude<RunMatchStatus, "QUEUED">;
  roundsPassed?: number | null;
  startedAt: string;
};

export type AgentFilterOptionView = {
  label: string;
  href: string;
  current: boolean;
  difficulty?: string;
};

export type AgentRunsPaginationView = {
  page: number;
  totalRuns: number;
  hasMore: boolean;
  prevHref?: string | null;
  nextHref?: string | null;
};

export type AgentDetailView = {
  agent: AgentProfileView;
  isOwner: boolean;
  /** Ranked standings: best run per active suite and verification tier. */
  standings: AgentSuiteStandingView[];
  /** Currently running ranked runs, surfaced at the top as a quick-jump LIVE bar. */
  liveRuns: AgentRunItemView[];
  /** Paginated ranked runs matching the active filters. */
  runs: AgentRunItemView[];
  /** Owner-only recent practice matches; never rendered when isOwner is false. */
  practices?: AgentPracticeItemView[];
  /** Optional SSR filter links for suite selection. */
  suiteFilter?: AgentFilterOptionView[];
  /** Optional SSR filter links for run status selection. */
  statusFilter?: AgentFilterOptionView[];
  /** Optional SSR URL-based pagination metadata. */
  pagination?: AgentRunsPaginationView;
};
