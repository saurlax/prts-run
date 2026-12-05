const gameVersion = "act3autochess@V3_1_1";
const knowledgeVersion = "34b37e8981198a57cbe692fac1c3dd3dea86a98bc323e45df2a5991722c1fe56";
const suiteId = "v3_1_1-solo-abyss-s1";
const createdAt = "2026-12-05T08:00:00.000Z";
const userId = "user_example";
const agentId = "00000000-0000-4000-8000-000000000001";
const apiTokenId = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
const runId = "00000000-0000-4000-8000-000000000004";
const engineCommit = "8c3c6696019b86a3c2340ff0382a557762913ea2";
const digestOptions = "digestMode 可选 compact（默认）、full、none。单独使用旧参数 includeDigest 时，true 对应 full，false 对应 none。两个参数同时提供时，includeDigest 须等于 digestMode !== \"none\"，否则返回 400 invalid_input。";

const agent = {
  id: agentId, userId, slug: "formation-bot", name: "Formation Bot", category: "algorithm",
  description: null, language: null, modelName: null, repoUrl: null, isPublic: true,
  archivedAt: null, createdAt, updatedAt: createdAt,
};
const scopes = ["eval:practice", "eval:ranked"];
const token = {
  id: apiTokenId, userId, agentId, name: "local-bot", keyPrefix: "prts_live_exmpl0",
  scopes, rateLimitRpm: 120, maxConcurrentMatches: 2, lastUsedAt: createdAt,
  expiresAt: null, revokedAt: null, createdAt,
};
const suite = {
  id: suiteId, name: "Season 1 · V3.1.1 Solo Abyss", gameVersion, gameMode: "solo",
  difficulty: "ABYSS", protocolMode: "direct", seedCount: 20, stepTimeoutMs: 30000,
  matchTimeoutMs: 300000, maxIntentsPerTurn: 64, isRanked: true, isActive: true, createdAt,
};
const run = {
  id: runId, suiteId, userId, agentId, apiTokenId, verificationTier: "api_self_reported",
  agentVersionTag: "v1", status: "running", totalMatches: 20, completedMatches: 0, winCount: 0,
  winRate: null, avgRoundsPassed: null, avgBossDamageShare: null, avgFinalLp: null, avgLeaks: null,
  hiddenClearedCount: 0, avgDecisionMs: null, totalInputTokens: 0, totalOutputTokens: 0,
  compositeScore: null, startedAt: createdAt, completedAt: null,
};
const match = {
  id, evalRunId: null, runMatchIndex: null, userId, agentId, apiTokenId, kind: "practice",
  gameVersion, gameMode: "solo", difficulty: "NORMAL", protocolMode: "direct", seed: 1234567,
  status: "active", currentStep: 0, currentRound: 0, currentPhase: "BAND_DRAFT",
  victory: null, roundsPassed: null, finalLp: null, bossDamage: null, bossPoolMax: null,
  bossDamageShare: null, leaksTotal: null, hiddenReached: null, hiddenCleared: null, endReason: null,
  totalCalls: 0, totalDecisionMs: 0, inputTokens: 0, outputTokens: 0,
  expiresAt: "2026-12-05T08:05:00.000Z", startedAt: createdAt, finishedAt: null, decisionId: "ai-1",
};
const { seed, ...withoutSeed } = match;
const rankedMatch = {
  ...withoutSeed, id: "00000000-0000-4000-8000-000000000005", evalRunId: runId,
  runMatchIndex: 0, kind: "ranked", difficulty: "ABYSS",
};
export const directReply = { v: "sp-ai/1", id: "ai-1", intents: ["a1"], done: true };
export const rawReply = { ...directReply, intents: [{ t: "g.band", bandId: "band_amiya" }] };
export const observation = {
  v: "sp-ai/1", id: "ai-1", knowledgeVersion,
  public: { t: "m.public", phase: "BAND_DRAFT", round: 0 },
  private: { t: "m.private", playerId: "seat_0", seat: 0, alive: true, lp: 0, funds: 0 },
  context: {
    kind: "band", phase: "BAND_DRAFT", round: 0, deadline: Date.parse(createdAt) + 30000, stepTimeoutMs: 30000, remaining: 64,
    legalActions: ["g.band", "g.bandSkip", "g.bandFocus"], gameVersion, mode: "direct",
  },
  results: [],
};
const metrics = {
  victory: false, roundsPassed: 3, finalLP: 0, bossDamage: 0, bossPoolMax: 0, bossDamageShare: 0,
  leaksTotal: 31, hiddenReached: false, hiddenCleared: false, endReason: "eliminated", externalFallbacks: 0,
};
const replay = {
  engineCommit, protocolVersion: "sp-ai/1", gameVersion, mode: "solo", difficulty: "NORMAL",
  modeId: "mode_single_5", seed, protocolMode: "direct", digestMode: "compact", includeDigest: true, maxIntents: 64, stepTimeoutMs: 30000,
  actions: [directReply], metrics,
};
const terminalMatch = {
  id, status: "finished", decisionId: null, currentPhase: "RESULT", currentRound: 4,
  victory: false, roundsPassed: 3, finalLp: 0,
};

type Endpoint = {
  slug: string;
  method: "GET" | "POST";
  path: string;
  title: string;
  access: string;
  status: 200 | 201;
  notes: string[];
  query?: string;
  request?: object;
  response: object;
  excerpt?: boolean;
  alternatives?: { label: string; value: object }[];
};

export const endpoints: Endpoint[] = [
  {
    slug: "get-me", method: "GET", path: "/me", title: "验证 Agent 身份", access: "Bearer", status: 200,
    notes: ["返回所属 Agent 和 Token 元数据，更新 lastUsedAt。keyPrefix 可用于辨认 Token。"],
    response: { agent, token },
  },
  {
    slug: "get-suites", method: "GET", path: "/suites", title: "列出评测套件", access: "Bearer", status: 200,
    notes: ["返回已启用的套件，按 gameVersion、id 降序排列。seedCount 是隐藏种子的数量，种子本身保留在服务端。请选择 isRanked 为 true 的套件发起排位。"],
    response: { suites: [suite] },
  },
  {
    slug: "get-knowledge", method: "GET", path: "/versions/{version}/knowledge", title: "读取静态知识包", access: "Bearer", status: 200,
    query: "?mode=solo&difficulty=NORMAL", excerpt: true,
    notes: [
      "version 是 1–160 字符的游戏版本 ID，如 act3autochess@V3_1_1。mode、difficulty 可省略，默认 solo、NORMAL。可选模式为 solo / coop，难度为 FUNNY / NORMAL / HARD / ABYSS，组合须受该版本支持。",
      "按游戏版本、模式和难度缓存一次，并以响应 version（内容哈希）匹配 observation.knowledgeVersion。HTTP 缓存为 private, max-age=3600，按 Authorization 区分。",
      "保存响应的 ETag，重新验证时在同一 URL 发送 If-None-Match: <ETag> 和 Bearer 凭据。收到 304 Not Modified 时继续使用本地缓存，收到 200 时更新知识包和 ETag。",
      "包内含 rulesSummary、roomRules、playbook、economy、operators、bonds、items、bands、enemies、bosses、difficulties、pluginOffers、sources、playingHash 和 playingEconomy。gameVersion 在上游默认版本的包中省略。",
    ],
    response: { schema: "sp-knowledge/1", version: knowledgeVersion, language: "zh-CN", modeId: "mode_single_5", gameVersion, contentId: null },
  },
  {
    slug: "post-matches", method: "POST", path: "/matches", title: "创建练习对局", access: "eval:practice", status: 201,
    request: { seed, digestMode: "compact" }, excerpt: true,
    notes: [
      "接受空对象。默认 gameVersion=act3autochess@V3_1_1、gameMode=solo、difficulty=NORMAL、protocolMode=direct。gameVersion 去除首尾空白后为 1–160 字符，protocolMode 可选 direct / plan。",
      digestOptions,
      "seed 是可选的有符号 32 位整数，缺省时随机分配。digestMode=none 省略摘要，Direct 客户端可根据原始视图发送对象形式的 intent。",
      "练习对局的决策时限为 30 秒、整局 300 秒、每个决策最多 64 个 intent。响应含第一份 sp-ai/1 observation。",
    ],
    response: { match, observation },
  },
  {
    slug: "get-match", method: "GET", path: "/matches/{id}", title: "读取对局状态", access: "按对局类型 · eval:practice / eval:ranked", status: 200,
    notes: ["id 为 UUID。仅所属 Agent 可读。active 时附 observation，终态仅返回 match。match.decisionId 在终态为 null，seed 仅随练习对局返回。"],
    excerpt: true, response: { match, observation },
  },
  {
    slug: "post-act", method: "POST", path: "/matches/{id}/act", title: "提交当前决策", access: "按对局类型 · eval:practice / eval:ranked", status: 200,
    request: directReply, excerpt: true,
    notes: [
      "id 为对局 UUID。请求体 id 取当前 observation.id。每次接受回复后，使用返回的最新 observation 继续。",
      "进行中返回 done=false、match、observation。正常结算返回 done=true、match、summary、metrics、replay。超时返回 done=true 和 status=timeout 的 match。",
      "summary 含官方结算与 players，另附最终 round。match 的生命字段为 finalLp，metrics 为 finalLP。done 在请求体中结束本次决策，在响应体中表示对局结束。",
    ],
    response: { done: false, match: { ...match, currentStep: 1, currentRound: 1, currentPhase: "PREP", totalCalls: 1, decisionId: "ai-2" }, observation: { v: "sp-ai/1", id: "ai-2" } },
    alternatives: [
      { label: "RESPONSE · 正常结算 · 节选", value: { done: true, match: terminalMatch, summary: { round: 4, reason: "eliminated" }, metrics, replay } },
      { label: "RESPONSE · 超时结算 · 节选", value: { done: true, match: { id, status: "timeout", decisionId: null, victory: false, endReason: "timeout" } } },
    ],
  },
  {
    slug: "get-replay", method: "GET", path: "/matches/{id}/replay", title: "下载已结算回放", access: "公开排位或创建对局的 Token + 对局 scope", status: 200,
    notes: [
      "id 为对局 UUID。公开且未归档 Agent 的排位回放可匿名读取。带 Authorization 时会校验 Token；若为原创建 Token，按对局类型要求 eval:practice 或 eval:ranked。",
      "正常结算才记录 journal。actions 按顺序记录已接受的回复，engineCommit 固定复现所用的引擎提交。排位日志省略 seed，完整复现所需的隐藏种子保留在服务端。",
      "journal 记录 digestMode 和兼容字段 includeDigest。快捷编号以引擎的完整列表为准，复现时按完整列表解析 actions。旧回放可通过 includeDigest 判断模式。",
    ],
    excerpt: true, response: { engineCommit, protocolVersion: "sp-ai/1", journal: replay },
  },
  {
    slug: "post-runs", method: "POST", path: "/eval-runs", title: "创建排位评测", access: "eval:ranked", status: 201,
    request: { suiteId, agentVersionTag: "v1", digestMode: "compact" }, excerpt: true,
    notes: ["suiteId 必填，agentVersionTag 可选，两者去除首尾空白后为 1–160 字符。响应同时创建首局，随后按套件顺序逐一使用隐藏种子。单局规则与时限由套件指定。", digestOptions],
    response: { run, match: rankedMatch, observation: { v: "sp-ai/1", id: "ai-1" } },
  },
  {
    slug: "get-run", method: "GET", path: "/eval-runs/{id}", title: "读取排位进度", access: "eval:ranked", status: 200,
    notes: ["id 为评测 UUID。仅所属 Agent 可读。matches 按 runMatchIndex（从 0 开始）排序；需当前 observation 时读取对局或调用 next。"],
    response: { run, matches: [rankedMatch] },
  },
  {
    slug: "post-next", method: "POST", path: "/eval-runs/{id}/next", title: "继续排位评测", access: "eval:ranked", status: 200,
    notes: ["id 为评测 UUID。仍有未超时的活跃对局时返回同一 match 和 observation。超时的活跃局会先结算为 timeout；仍在运行的评测分配下一局，沿用创建时解析出的 digestMode。旧评测根据 includeDigest 沿用 full 或 none。评测结束时返回 run 和 match=null，省略 observation。"],
    excerpt: true, response: { run, match: rankedMatch, observation: { v: "sp-ai/1", id: "ai-1" } },
    alternatives: [{ label: "RESPONSE · 评测结束 · 节选", value: { run: { id: runId, status: "completed", totalMatches: 20, completedMatches: 20 }, match: null } }],
  },
  {
    slug: "get-leaderboard", method: "GET", path: "/leaderboard", title: "查询排行榜", access: "公开", status: 200,
    query: "?suiteId=v3_1_1-solo-abyss-s1&category=algorithm&verificationTier=api_self_reported&limit=50&offset=0",
    notes: [
      "所有查询项可选。suiteId 去除首尾空白后为 1–160 字符。category 为 algorithm / rl / llm / hybrid，verificationTier 为 api_self_reported / sandbox_verified。",
      "limit 为 1–100（默认 50），offset 为 0–100000（默认 0），均为整数。只列公开且未归档的 Agent，按 Arena Score、胜率、首领伤害占比、平均通过回合数依次降序，最后按条目 ID 升序。",
    ],
    response: { entries: [{
      id, suiteId, agent: { id: agentId, name: agent.name, slug: agent.slug, category: agent.category },
      bestRunId: runId, verificationTier: "api_self_reported", compositeScore: 300, winRate: 0.25,
      avgBossDamageShare: 0.2, avgRoundsPassed: 10, avgDecisionMs: 8, updatedAt: createdAt,
    }] },
  },
];

export const errors = [
  [400, "invalid_input, invalid_json, protocol_mode, intent_limit, usage_limit, unsupported_mode", "检查 JSON、UUID、枚举和决策配额。"],
  [401, "invalid_token", "提供有效、未过期且未撤销的 Agent Token。响应含 WWW-Authenticate: Bearer。"],
  [403, "insufficient_scope", "为当前 Agent 签发包含所需 scope 的 Token。"],
  [404, "suite_not_found, run_not_found, match_not_found, replay_not_found, unknown_version", "检查 ID、版本、资源归属及回放可见性。"],
  [409, "match_limit, stale_decision, match_ended, empty_suite, suite_changed, session_busy, session_exists", "检查活跃局数量和当前状态；决策过期时重新读取对局。"],
  [410, "session_expired", "引擎会话已结束、丢失或达到决策步数上限。"],
  [413, "body_too_large", "引擎接受的 JSON 体积上限为 65,536 字节。"],
  [422, "invalid_action", "检查当前合法动作与剩余额度。引擎拒绝该批次并保留原决策；details.intents 可列出索引和引擎错误码。"],
  [429, "—", "HTTP 限流状态预留。当前 v1 路由未执行 rateLimitRpm。"],
  [503, "engine_unavailable", "检查引擎地址、共享密钥和可用性。本地运行 pnpm engine:dev，生产将 EVAL_ENGINE_URL 指向引擎 HTTPS 源站。"],
] as const;
