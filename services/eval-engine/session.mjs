import { isDeepStrictEqual } from 'node:util';
import { Match } from '../../engine/stronghold-protocol/server/match/Match.js';
import { AI_ACTIONS, validAIReply } from '../../engine/stronghold-protocol/server/match/externalAI.js';
import { validPlan, validUsage, validNote } from '../../engine/stronghold-protocol/server/match/aiPlan.js';
import { buildDeployMap, parseKey } from '../../engine/stronghold-protocol/server/match/board.js';
import { VirtualScheduler } from '../../engine/stronghold-protocol/server/match/scheduler.js';
import { C2S, DIRS, validateC2S } from '../../engine/stronghold-protocol/shared/protocol.js';
import { EngineError } from './protocol.mjs';
import { PullTransport } from './pull-transport.mjs';

const invalid = (message, details) => new EngineError(422, 'invalid_action', message, details);
const maxSteps = 4096;
const forbidden = () => { throw new Error('Evaluated seat attempted a built-in decision'); };
const compactActionScope = 'Compact shortcuts (board g.move shortcuts omitted; use digest.deployTargets with raw { t: "g.move", uid, to: { area: "board", row, col }, dir } to deploy or move operators). IDs last only for this observation, and a buy/reward ID fails with STALE_ACTION once an earlier action changed its slot.';

function gameplayIntent(intent) {
  // The upstream decoder ignores extra fields. Carry only protocol-defined gameplay fields.
  const fields = Object.keys(C2S[intent.t]).filter(key => key !== '$optional' && Object.hasOwn(intent, key));
  const normalized = Object.fromEntries(fields.map(key => [key, intent[key]]));
  if (intent.t === 'g.move') {
    const { area, row, col, idx, dir } = intent.to;
    normalized.to = area === 'board' ? { area, row, col } : { area, idx };
    if (!normalized.dir && DIRS.includes(dir)) normalized.dir = dir;
  }
  return { t: intent.t, ...normalized };
}

export class Session {
  constructor(id, settings, data, engineCommit) {
    Object.assign(this, { id, settings, data, engineCommit, actions: [], last: null });
  }

  async start() {
    const { gameVersion, mode, difficulty, modeId, seed, protocolMode, maxIntents } = this.settings;
    const direct = protocolMode === 'direct';
    this.summary = null;
    this.failure = null;
    this.boss = { damage: 0, pool: 0 };
    this.scheduler = new VirtualScheduler({ instantCombat: true });
    this.transport = new PullTransport();
    this.match = new Match({
      roomCode: 'EVAL', version: gameVersion, mode, difficulty, modeId, seed, data: this.data,
      scheduler: this.scheduler, clientCombat: false, soloUnlimited: mode === 'solo',
      botRehearsal: 0, botRehearsalDelegate: false, botStrategy: 'legacy',
      botStrategySeats: { 0: 'external' },
      seats: Array.from({ length: mode === 'solo' ? 1 : 4 }, (_, seat) => ({
        seat, playerId: `seat_${seat}`, name: `Seat ${seat}`, isBot: true, connected: true,
      })),
      externalAI: { transport: 'http', url: 'http://127.0.0.1', seats: [0], mode: protocolMode,
        manualWait: direct, knowledge: true, team: false, timeoutMs: 300_000, maxIntents },
      send: () => true, broadcast: () => {}, onEnd: summary => { this.summary = summary; },
    });
    const match = this.match;
    const external = match.externalAI;
    if (!external || match.seatBots[0]?.id !== 'external') throw new Error('External seat unavailable');
    external.transport = this.transport;
    // Upstream builds this prefix from the seed and exposes it in personal choice IDs.
    match.battlePrefix = 'eval';
    external.matchId = this.id;
    // The supervisor owns the wall clock. The virtual clock stays paused while a reply is pending.
    external.arm = () => {};
    external.fail = (job, reason = 'error') => {
      this.failure = reason;
      external.drop(job);
    };
    const start = external.start.bind(external);
    external.start = (player, decision) => {
      const started = start(player, { ...decision, fallback: () => {
        if (direct || !this.planResults || this.planResults.some(result => result.error)) forbidden();
        decision.fallback();
      } });
      if (!started) forbidden();
      return true;
    };
    if (direct) {
      const botFor = match.botFor.bind(match);
      const externalBot = { ...match.seatBots[0], pickBand: forbidden, pickCard: forbidden,
        prepBegin: forbidden, prepEnd: forbidden };
      match.botFor = player => player.seat === 0 ? externalBot : botFor(player);
    }
    const finishFinal = match._finishFinal.bind(match);
    match._finishFinal = (hidden, resultOf) => {
      if (!hidden && match.bossPool) {
        this.boss = { damage: match.bossPool.byPlayer.get('seat_0') ?? 0, pool: match.bossPool.maxHp };
      }
      return finishFinal(hidden, resultOf);
    };
    match.start();
    await this.advance();
    if (!this.observation) throw new Error('Match ended before its first decision');
    return { sessionId: this.id, engineCommit: this.engineCommit,
      knowledgeVersion: external.knowledge.version, observation: this.view(), spectator: this.spectatorView() };
  }

  spectatorView(includeBoard = false) {
    const match = this.match;
    const seat = match.order.find(player => player.seat === 0);
    const deployField = match.deployFieldOf(seat);
    const deployOverrides = [];
    if (Object.keys(seat.deviceOverrides).length || Object.keys(seat.tileOverrides).length) {
      const base = buildDeployMap(match.stage, { field: deployField });
      const current = match.deployMapFor(seat, deployField);
      for (const key of new Set([...base.keys(), ...current.keys()])) {
        if (base.get(key) === current.get(key)) continue;
        const [row, col] = parseKey(key);
        deployOverrides.push({ row, col, deployable: current.get(key) ?? null });
      }
    }
    return {
      maxLp: seat.gd.startLp(seat.bandId),
      deployField,
      ...(deployOverrides.length ? { deployOverrides } : {}),
      lastBattle: match.externalAI.battleFor(seat),
      bossDamage: match.bossPool?.byPlayer.get(seat.playerId) ?? null,
      ...(includeBoard ? { public: match.publicView(), private: seat.privateView() } : {}),
    };
  }

  compactView() {
    const source = this.observation;
    if (this.compact?.source === source) return this.compact;
    const actions = [];
    const upstreamIds = new Map();
    const targets = new Map();
    for (const action of source.digest.actions) {
      const { intent } = action;
      if (intent?.t === 'g.move' && intent?.to?.area === 'board') {
        const { row, col } = intent.to;
        if (!targets.has(intent.uid)) targets.set(intent.uid, new Map());
        targets.get(intent.uid).set(`${row},${col}`, [row, col]);
        continue;
      }
      const id = `a${actions.length + 1}`;
      upstreamIds.set(id, action.id);
      actions.push({ ...action, id });
    }
    const digest = { ...source.digest, actions, actionScope: compactActionScope };
    if (source.context.kind === 'prep') {
      digest.deployTargets = Array.from(targets, ([uid, tiles]) => ({ uid, tiles: [...tiles.values()] }));
    }
    this.compact = { source, observation: { ...source, digest }, upstreamIds };
    return this.compact;
  }

  view() {
    if (this.settings.digestMode === 'full') return this.observation;
    if (this.settings.digestMode === 'compact') return this.compactView().observation;
    const { digest, ...observation } = this.observation;
    void digest;
    return observation;
  }

  checkEngine() {
    const { match, scheduler } = this;
    if (match.errorCount || match.simErrors || scheduler.errors.length || match.externalAI.metrics.fallbacks) {
      throw new Error('Stronghold reported an engine error or a fallback');
    }
  }

  async advance() {
    this.observation = null;
    this.compact = null;
    const { match, scheduler, transport } = this;
    for (let step = 0; step < 100_000; step++) {
      this.checkEngine();
      if (this.failure || this.summary) return;
      if (match.externalAI.inflight.size) {
        const observation = await transport.next();
        const { stepTimeoutMs } = this.settings;
        this.observation = observation.context.deadline ? observation : {
          ...observation,
          context: { ...observation.context, deadline: Date.now() + stepTimeoutMs, stepTimeoutMs },
        };
        return;
      }
      if (!scheduler.runNext()) break;
    }
    throw new Error('Match stalled outside a decision');
  }

  validate(reply) {
    const observation = this.observation;
    if (reply?.id !== observation.id) throw new EngineError(409, 'stale_decision', 'The decision ID is out of date.');
    const shortcuts = new Map(observation.digest.actions.map(({ id, intent }) => [id, intent]));
    const upstreamIds = this.settings.digestMode === 'compact' ? this.compactView().upstreamIds : null;
    const upstreamId = id => upstreamIds ? upstreamIds.get(id) : id;
    if (this.settings.protocolMode === 'plan') {
      const choiceId = upstreamId(reply.plan?.choice);
      const choice = shortcuts.get(choiceId);
      const { done, ...planReply } = reply;
      if (reply.v !== 'sp-ai/1' || (done !== undefined && done !== true) ||
          !Object.keys(planReply).every(key => ['v', 'id', 'plan', 'usage', 'note'].includes(key)) ||
          !validPlan(reply.plan) || !validUsage(reply.usage) || !validNote(reply.note) ||
          (reply.plan.choice && (!choice || !['g.band', 'g.bandSkip', 'g.choice', 'g.offer', 'g.reward'].includes(choice.t)))) {
        throw invalid('The reply must contain a valid sp-ai/1 plan and an available choice.');
      }
      return {
        reply: choiceId === undefined ? planReply : { ...planReply, plan: { ...reply.plan, choice: choiceId } },
        appliedIntents: choice ? [gameplayIntent(choice)] : [],
      };
    }
    if (!validAIReply(reply, observation.id, observation.context.remaining)) throw invalid('Invalid sp-ai/1 reply for this decision.');
    const appliedIntents = [];
    const intents = reply.intents.map((action, index) => {
      const actionId = typeof action === 'string' ? upstreamId(action) : undefined;
      const intent = typeof action === 'string' ? shortcuts.get(actionId) : action;
      if (validateC2S(intent) !== null || !AI_ACTIONS[observation.context.kind].includes(intent?.t)) {
        throw invalid('Invalid intent for this decision.', { index });
      }
      const normalized = gameplayIntent(intent);
      appliedIntents.push(normalized);
      return typeof action === 'string' ? actionId : normalized;
    });
    return { reply: { ...reply, intents }, appliedIntents };
  }

  async apply(reply) {
    const external = this.match.externalAI;
    const job = external.jobs.get(reply.id);
    const results = job.state.results;
    this.transport.pending.reply(reply);
    this.planResults = this.settings.protocolMode === 'plan' ? results : null;
    try {
      await external.waitForIdle();
    } finally {
      this.planResults = null;
    }
    this.checkEngine();
    const errors = results.flatMap((result, index) => result.error ? [{ index, code: result.error }] : []);
    if (errors.length || this.failure) {
      throw invalid(this.failure ? 'The reply did not complete the decision. Send legal intents or keep done false.' :
        'The engine rejected an intent.', errors.length ? { intents: errors } : undefined);
    }
    await this.advance();
  }

  async act(input) {
    if (this.last?.input.id === input?.id && isDeepStrictEqual(this.last.input, input)) return this.last.response;
    if (this.summary) throw new EngineError(409, 'match_ended', 'The match has ended.');
    if (this.actions.length >= maxSteps) throw new EngineError(410, 'session_expired', 'The match reached its decision limit.');
    const { round: decisionRound, phase: decisionPhase, kind: decisionKind } = this.observation.context;
    const { reply, appliedIntents } = this.validate(input);
    const appliedAction = { decisionRound, decisionPhase, decisionKind, intents: appliedIntents };
    try {
      await this.apply(reply);
    } catch (error) {
      if (!(error instanceof EngineError) || error.status !== 422) throw error;
      // Upstream applies a batch sequentially. Rebuild accepted history so a rejected batch is atomic.
      const observation = this.observation;
      const compact = this.compact;
      this.dispose();
      await this.start();
      for (const action of this.actions) await this.apply(action);
      this.observation = observation;
      this.compact = compact;
      throw error;
    }
    const { usage, note, ...action } = reply;
    void usage;
    void note;
    this.actions.push(action);
    const response = this.summary ? this.finish() : {
      done: false, observation: this.view(), spectator: this.spectatorView(),
    };
    response.spectator.appliedAction = appliedAction;
    this.last = { input, response };
    return response;
  }

  finish() {
    const { seed, ...officialSummary } = this.summary;
    void seed;
    const summary = { ...officialSummary, round: this.match.round };
    const seat = summary.players.find(player => player.seat === 0);
    const { damage, pool } = this.boss;
    const metrics = { victory: seat.victory, roundsPassed: seat.roundsPassed, finalLP: seat.lp,
      bossDamage: damage, bossPoolMax: pool, bossDamageShare: pool ? damage / pool : 0,
      leaksTotal: seat.stats.leaks, hiddenReached: summary.hiddenReached, hiddenCleared: summary.hiddenCleared,
      endReason: summary.reason, externalFallbacks: this.match.externalAI.metrics.fallbacks };
    const replay = { engineCommit: this.engineCommit, protocolVersion: 'sp-ai/1',
      ...this.settings, actions: this.actions, metrics };
    const spectator = this.spectatorView(true);
    this.dispose();
    this.match = this.scheduler = this.transport = this.data = null;
    return { done: true, summary, metrics, replay, spectator };
  }

  dispose() {
    this.match?.dispose();
    this.scheduler?.dispose();
  }
}
