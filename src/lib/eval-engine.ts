import { z } from "zod";

import type { Match } from "@/db/schema";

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

export type EngineStep =
  | { accepted: false }
  | {
      accepted: true;
      round: number;
      phase: string | null;
      state: Record<string, unknown>;
      result?: MatchResult;
    };

export interface EvalEngine {
  // Transitions use the persisted match snapshot and decision ID so rollback can safely retry.
  advance(match: Match, reply: EvalReply): Promise<EngineStep>;
}

export const evalEngine: EvalEngine | undefined = undefined;

export function decisionId(match: Pick<Match, "id" | "currentStep">) {
  return `${match.id}:${match.currentStep}`;
}
