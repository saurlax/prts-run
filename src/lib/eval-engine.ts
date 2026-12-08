import { z } from "zod";

import type { Match } from "@/db/schema";
import { ApiError } from "@/lib/api-response";
import type { EngineSpectatorState, SpectatorViews } from "@/lib/match-frames";

export const DIGEST_MODES = ["compact", "full", "none"] as const;
export type DigestMode = (typeof DIGEST_MODES)[number];

const tokenCount = z.int32().nonnegative();
const usage = z.strictObject({
  inputTokens: tokenCount.optional(),
  outputTokens: tokenCount.optional(),
  cachedTokens: tokenCount.optional(),
}).refine((value) => (value.cachedTokens ?? 0) <= (value.inputTokens ?? 0), "Cached tokens exceed input tokens.");

const envelope = {
  v: z.literal("sp-ai/1"),
  id: z.string().min(1).max(128),
  usage: usage.optional(),
};

export const replyEnvelope = z.union([
  z.strictObject({
    ...envelope,
    intents: z.array(z.union([
      z.string().min(1).max(128),
      z.looseObject({ t: z.string().min(1).max(128) }),
    ])).max(1024),
    done: z.boolean(),
  }).refine((reply) => reply.done || reply.intents.length > 0, "Expected intents or done: true."),
  z.strictObject({
    ...envelope,
    plan: z.record(z.string(), z.json()).nullable(),
    done: z.boolean().optional(),
    note: z.string().max(500).optional(),
  }),
]);

export type EvalReply = z.infer<typeof replyEnvelope>;

export type MatchResult = Pick<Match,
  "victory" | "roundsPassed" | "finalLp" | "bossDamage" | "bossPoolMax" |
  "bossDamageShare" | "leaksTotal" | "hiddenReached" | "hiddenCleared" | "endReason"
>;

export type EngineObservation = Record<string, unknown> & SpectatorViews & {
  v: "sp-ai/1";
  id: string;
  knowledgeVersion: string;
  context: {
    round: number; phase: string; kind: string; remaining: number;
    deadline: number; stepTimeoutMs?: number;
  };
};

type EngineStart = {
  sessionId: string;
  engineCommit: string;
  knowledgeVersion: string;
  observation: EngineObservation;
  spectator?: EngineSpectatorState;
};

export type EngineMetrics = Omit<MatchResult, "finalLp"> & { finalLP: number; externalFallbacks: number };
export type EngineSummary = Record<string, unknown> & {
  round: number; reason: string; victory: boolean; durationMs: number; stageId: string | null;
};

export type EngineStep =
  | { done: false; observation: EngineObservation; spectator?: EngineSpectatorState }
  | { done: true; summary: EngineSummary; metrics: EngineMetrics; spectator?: EngineSpectatorState & SpectatorViews; replay: Record<string, unknown> & {
      engineCommit: string; protocolVersion: "sp-ai/1";
    } };

export function engineUnavailable() {
  return new ApiError(503, "engine_unavailable", "The evaluation engine is unavailable.");
}

async function engineRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const base = process.env.EVAL_ENGINE_URL;
  if (!base) throw engineUnavailable();
  const secret = process.env.EVAL_ENGINE_SECRET;
  const headers = new Headers();
  if (secret) headers.set("Authorization", `Bearer ${secret}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${base.replace(/\/+$/, "")}/internal/${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error", signal: AbortSignal.timeout(25_000), cache: "no-store",
    });
  } catch {
    throw engineUnavailable();
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => { throw engineUnavailable(); });
  if (!response.ok) {
    const { error } = payload ?? {};
    if ([400, 404, 409, 410, 413, 422].includes(response.status) && error?.code && error?.message) {
      throw new ApiError(response.status, error.code, error.message, error.details);
    }
    throw engineUnavailable();
  }
  return payload as T;
}

type KnowledgePack = Record<string, unknown> & { version: string };
const knowledgeTtlMs = 10 * 60_000;
const knowledgeCache = new Map<string, { result: Promise<KnowledgePack>; expiresAt: number }>();

export const evalEngine = {
  start(match: Match, digestMode: DigestMode, maxIntents: number, stepTimeoutMs: number) {
    return engineRequest<EngineStart>("sessions", "POST", {
      sessionId: match.id, gameVersion: match.gameVersion, mode: match.gameMode, difficulty: match.difficulty,
      seed: match.seed, protocolMode: match.protocolMode, digestMode, includeDigest: digestMode !== "none",
      maxIntents, stepTimeoutMs,
    });
  },
  advance(id: string, reply: EvalReply) {
    return engineRequest<EngineStep>(`sessions/${id}/act`, "POST", reply);
  },
  async release(id: string) {
    if (!process.env.EVAL_ENGINE_URL) return;
    try {
      await engineRequest<void>(`sessions/${id}`, "DELETE");
    } catch (error) {
      // The supervisor reclaims unreachable sessions through its idle timeout.
      if (!(error instanceof ApiError)) throw error;
    }
  },
  knowledge(version: string, mode: string, difficulty: string) {
    const query = new URLSearchParams({ mode, difficulty });
    const path = `versions/${encodeURIComponent(version)}/knowledge?${query}`;
    const cached = knowledgeCache.get(path);
    if (cached && cached.expiresAt > Date.now()) return cached.result;

    const entry = {
      expiresAt: Infinity,
      result: engineRequest<KnowledgePack>(path).then((pack) => {
        entry.expiresAt = Date.now() + knowledgeTtlMs;
        return pack;
      }, (error) => {
        knowledgeCache.delete(path);
        throw error;
      }),
    };
    knowledgeCache.set(path, entry);
    return entry.result;
  },
};
