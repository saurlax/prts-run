import type { EngineMetrics, EngineSummary, EvalReply } from "@/lib/eval-engine";

export type DeployField = "normal" | "bossL" | "bossR";
export type DeployOverride = { row: number; col: number; deployable: "melee" | "ranged" | null };
type Direction = "UP" | "RIGHT" | "DOWN" | "LEFT";
type PieceKind = "chess" | "item" | "token";
export type TokenUsage = { inputTokens: number; outputTokens: number; cachedTokens: number };

type WirePiece = {
  uid: number; id: string; kind: PieceKind; golden: boolean; tier: number | null;
  items: { uid: number; id: string }[]; count: number; ownerUid: number | null;
};
type WireBoardPiece = WirePiece & { row: number; col: number; dir: Direction };
type WireBond = { bondId: string; count: number; active: boolean; tier: number; layers: number; tempLayers?: number; off?: boolean };
type WireSlot = { id: string; kind: "item" | "chess"; price: number; sold: boolean; frozen?: boolean };

export type SpectatorBattle = {
  round: number; boss?: boolean; lp: number; lpLoss: number; killed: number; total: number;
  leaks: { enemyKey: string; count: number; counted: number; gates: string[] }[];
  units: { uid: number | null; id: string; kind: string; dmg: number; kills: number; taken: number; heal: number }[];
};

export type SpectatorViews = {
  public: {
    stageId: string | null; hiddenRound: number; bossId: string | null; hiddenBossId: string | null;
    bossPairs: string[][] | null; bossHp?: { hp: number; max: number };
  };
  private: {
    playerId: string; lp: number; funds: number; bandId: string | null;
    board: WireBoardPiece[]; hand: (WirePiece | null)[]; temp: (WirePiece | null)[]; bonds: WireBond[];
    deployCap: number; deployCount: number;
    shop: { level: number; maxLevel: number; refreshPrice: number; upgradePrice: number; frozen: boolean;
      freeRefreshes: number; slots: (WireSlot | null)[] };
    stats: { leaks: number };
  };
};

export type EngineSpectatorState = {
  maxLp: number; deployField: DeployField; lastBattle: SpectatorBattle | null; bossDamage: number | null;
  deployOverrides?: DeployOverride[];
  appliedAction?: EngineAppliedAction;
};

type RawIntent = Extract<EvalReply, { intents: unknown[] }>["intents"][number];
export type EngineAppliedAction = {
  decisionRound: number; decisionPhase: string; decisionKind: string; intents?: RawIntent[];
};

function piece({ uid, id, kind, golden, tier, items, count, ownerUid }: WirePiece) {
  return { uid, defId: id, kind, elite: golden, tier, equips: items.map(({ uid, id }) => ({ uid, id })),
    isSummon: kind === "token", count, ownerUid };
}

function slot({ id, kind, price, sold, frozen }: WireSlot) {
  return { id, kind, price, sold, frozen: frozen ?? false };
}

function battle(report: SpectatorBattle | null): SpectatorBattle | null {
  if (!report) return null;
  const { round, boss, lp, lpLoss, killed, total, leaks, units } = report;
  return { round, boss, lp, lpLoss, killed, total,
    leaks: leaks.map(({ enemyKey, count, counted, gates }) => ({ enemyKey, count, counted, gates: [...gates] })),
    units: units.map(({ uid, id, kind, dmg, kills, taken, heal }) => ({ uid, id, kind, dmg, kills, taken, heal })) };
}

const intentNumbers: Readonly<Record<string, readonly string[]>> = {
  "g.band": [], "g.bandSkip": [], "g.bandFocus": [], "g.choice": ["idx"], "g.offer": ["idx"],
  "g.offerRefresh": ["idx"], "g.buy": ["slot"], "g.sell": ["uid"], "g.move": ["uid"],
  "g.refresh": [], "g.freeze": [], "g.levelUp": [], "g.equip": ["itemUid", "targetUid", "replaceUid"],
  "g.unequip": ["itemUid"], "g.art": ["itemUid", "row", "col"], "g.destroy": ["uid"], "g.reward": ["idx"], "g.ready": [],
};
const shortcut = /^a[1-9][0-9]{0,5}$/;

function intentSummary(intent: RawIntent) {
  if (typeof intent === "string") return { type: "shortcut", id: shortcut.test(intent) ? intent : null };
  const { t, to, dir } = intent;
  if (!Object.hasOwn(intentNumbers, t)) return { type: "intent" };
  const target = t === "g.move" && to && typeof to === "object" && !Array.isArray(to) ? to as Record<string, unknown> : {};
  const facing = t === "g.move" || t === "g.art" ? dir ?? target.dir : undefined;
  const numeric = Object.fromEntries(intentNumbers[t]
    .filter(key => Number.isSafeInteger(intent[key])).map(key => [key, intent[key] as number]));
  return {
    type: t,
    ...numeric,
    ...(target.area === "board" && typeof target.row === "number" && typeof target.col === "number"
      ? { to: { area: "board", row: target.row, col: target.col } }
      : (target.area === "hand" || target.area === "temp") && typeof target.idx === "number"
        ? { to: { area: target.area, idx: target.idx } }
        : {}),
    ...(facing === "UP" || facing === "RIGHT" || facing === "DOWN" || facing === "LEFT" ? { dir: facing } : {}),
  };
}

export function summarizeAction(reply: EvalReply | undefined, decision?: EngineAppliedAction) {
  if (!reply) return null;
  const anchor = decision && {
    decisionRound: decision.decisionRound, decisionPhase: decision.decisionPhase, decisionKind: decision.decisionKind,
  };
  if ("intents" in reply) {
    return { ...anchor, mode: "direct" as const, done: reply.done,
      intents: (decision?.intents ?? reply.intents).map(intentSummary) };
  }
  const { plan, note } = reply;
  const size = (value: unknown) => Array.isArray(value) ? value.length : 0;
  // Plans accept arbitrary preference IDs and free text. Persist structural facts about those fields.
  return { ...anchor, mode: "plan" as const, done: reply.done ?? true, noteProvided: !!note,
    ...(decision?.intents?.length ? { intents: decision.intents.map(intentSummary) } : {}),
    plan: plan && {
      buy: size(plan.buy), keep: size(plan.keep), sell: size(plan.sell), bonds: size(plan.bonds),
      placements: size(plan.placements), hasEconomy: !!plan.economy, hasItems: !!plan.items,
      choice: typeof plan.choice === "string" && shortcut.test(plan.choice) ? plan.choice : null,
    } };
}

export type SpectatorPiece = ReturnType<typeof piece>;
export type SpectatorBoardPiece = SpectatorPiece & { row: number; col: number; dir?: Direction };
export type SpectatorAction = NonNullable<ReturnType<typeof summarizeAction>>;
export type SpectatorResult = {
  summary: { round: number; reason: string; victory: boolean; durationMs: number | null };
  metrics: { [K in keyof Omit<EngineMetrics, "externalFallbacks">]: EngineMetrics[K] | null };
};

export type SpectatorFrame = {
  step: number; round: number; phase: string; kind: string; timestamp: string; decisionMs: number | null;
  usage: { step: TokenUsage; total: TokenUsage };
  stageId: string | null; deployField: DeployField; isBossRound: boolean; bandId: string | null;
  deployOverrides?: DeployOverride[];
  board: SpectatorBoardPiece[]; hand: (SpectatorPiece | null)[]; temp: (SpectatorPiece | null)[];
  deployCap: number; deployCount: number;
  lp: number; maxLp: number | null; gold: number;
  shopLevel: number; shopMaxLevel: number; upgradePrice: number; refreshPrice: number; shopFrozen: boolean; freeRefreshes: number;
  shopSlots: (ReturnType<typeof slot> | null)[];
  bonds: { id: string; count: number; active: boolean; tier: number; layers: number; tempLayers: number; off?: boolean }[];
  boss: { bossId: string | null; bossHp: number | null; bossDamage: number | null;
    bossPoolMax: number | null; bossDamageShare: number | null };
  action: SpectatorAction | null; lastBattle: SpectatorBattle | null;
  result: SpectatorResult | null;
};

type FrameContext = {
  step: number; timestamp: Date; decisionMs?: number; reply?: EvalReply; totals?: Partial<TokenUsage>;
  decision?: EngineAppliedAction;
};

export function extractSpectatorFrame(
  observation: SpectatorViews & { context: { round: number; phase: string; kind: string } },
  input: FrameContext,
  state?: EngineSpectatorState,
): SpectatorFrame {
  const { public: pub, private: own, context: { round, phase, kind } } = observation;
  const { shop } = own;
  const pair = pub.bossPairs?.find(players => players.includes(own.playerId));
  const deployField = state?.deployField ?? (pair ? (pair[1] === own.playerId ? "bossR" : "bossL") : "normal");
  const bossPoolMax = pub.bossHp?.max ?? null;
  const bossDamage = state?.bossDamage ?? null;
  return {
    ...frameContext({ ...input, decision: state?.appliedAction ?? input.decision }),
    round, phase, kind, stageId: pub.stageId, deployField,
    isBossRound: deployField !== "normal",
    ...(state?.deployOverrides && { deployOverrides: state.deployOverrides.map(({ row, col, deployable }) => ({ row, col, deployable })) }),
    bandId: own.bandId,
    board: own.board.map(({ row, col, dir, ...p }) => ({ ...piece(p), row, col, dir })),
    hand: own.hand.map(p => p && piece(p)),
    temp: own.temp.map(p => p && piece(p)),
    deployCap: own.deployCap, deployCount: own.deployCount,
    lp: Math.max(0, own.lp), maxLp: state?.maxLp ?? null, gold: own.funds,
    shopLevel: shop.level, shopMaxLevel: shop.maxLevel, upgradePrice: shop.upgradePrice, refreshPrice: shop.refreshPrice,
    shopFrozen: shop.frozen, freeRefreshes: shop.freeRefreshes,
    shopSlots: shop.slots.map(s => s && slot(s)),
    bonds: own.bonds.map(({ bondId, count, active, tier, layers, tempLayers, off }) =>
      ({ id: bondId, count, active, tier, layers, tempLayers: tempLayers ?? 0, ...(off ? { off } : {}) })),
    boss: {
      bossId: round === pub.hiddenRound ? pub.hiddenBossId : pub.bossId,
      bossHp: pub.bossHp?.hp ?? null, bossDamage, bossPoolMax,
      bossDamageShare: bossPoolMax && bossDamage !== null ? bossDamage / bossPoolMax : null,
    },
    lastBattle: battle(state?.lastBattle ?? null),
    result: null,
  };
}

function usage(value?: Partial<TokenUsage>): TokenUsage {
  return { inputTokens: value?.inputTokens ?? 0, outputTokens: value?.outputTokens ?? 0, cachedTokens: value?.cachedTokens ?? 0 };
}

function frameContext({ step, timestamp, decisionMs, reply, totals, decision }: FrameContext) {
  return { step, timestamp: timestamp.toISOString(), decisionMs: decisionMs ?? null,
    usage: { step: usage(reply?.usage), total: usage(totals) }, action: summarizeAction(reply, decision) };
}

export function settleSpectatorFrame(frame: SpectatorFrame, input: FrameContext, outcome:
  | { summary: EngineSummary; metrics: EngineMetrics }
  | { timeout: true; leaksTotal?: number },
): SpectatorFrame {
  const timeout = "timeout" in outcome;
  const { round, reason, victory, durationMs } = timeout
    ? { round: frame.round, reason: "timeout", victory: false, durationMs: null }
    : outcome.summary;
  const reported = timeout ? null : outcome.metrics;
  const metrics: SpectatorResult["metrics"] = {
    victory: reported?.victory ?? victory,
    roundsPassed: reported?.roundsPassed ?? null, finalLP: reported?.finalLP ?? frame.lp,
    bossDamage: reported?.bossDamage ?? frame.boss.bossDamage, bossPoolMax: reported?.bossPoolMax ?? frame.boss.bossPoolMax,
    bossDamageShare: reported?.bossDamageShare ?? frame.boss.bossDamageShare,
    leaksTotal: timeout ? outcome.leaksTotal ?? null : outcome.metrics.leaksTotal,
    hiddenReached: reported?.hiddenReached ?? null, hiddenCleared: reported?.hiddenCleared ?? null, endReason: reason,
  };
  const actionContext = frameContext(input);
  const action = frame.step === input.step ? frame.action ?? actionContext.action : actionContext.action;
  return { ...frame, ...actionContext, round, phase: "RESULT", kind: "result", lp: metrics.finalLP ?? frame.lp,
    action: timeout ? null : action,
    result: { summary: { round, reason, victory, durationMs }, metrics } };
}

export function frameRecord(matchId: string, frame: SpectatorFrame) {
  const { step, round, phase, decisionMs, timestamp } = frame;
  return { matchId, step, round, phase, decisionMs, frameJson: frame,
    byteSize: Buffer.byteLength(JSON.stringify(frame)), createdAt: new Date(timestamp) };
}
