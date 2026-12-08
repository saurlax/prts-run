import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { safeHttpUrl } from "@/components/spectator/format";
import { db } from "@/db";
import { AGENT_CATEGORIES, API_TOKEN_SCOPES, agents, apiTokens, leaderboardEntries } from "@/db/schema";
import { ApiError } from "@/lib/api-response";
import { generateApiToken, tokenMetadata, type Transaction } from "@/lib/api-tokens";

const agentFields = {
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(100),
  category: z.enum(AGENT_CATEGORIES),
  description: z.string().trim().max(4000).nullish(),
  language: z.string().trim().min(1).max(80).nullish(),
  modelName: z.string().trim().min(1).max(160).nullish(),
  repoUrl: z.string().max(2048).refine(value => safeHttpUrl(value) !== null,
    "Repository URL must use HTTP(S) and contain no credentials.").nullish(),
  isPublic: z.boolean().optional(),
};

export const newAgent = z.strictObject(agentFields);
export const agentPatch = newAgent.partial().refine((patch) => Object.keys(patch).length > 0);
export const newToken = z.strictObject({
  name: z.string().trim().min(1).max(100),
  scopes: z.array(z.enum(API_TOKEN_SCOPES)).min(1).max(API_TOKEN_SCOPES.length)
    .refine((scopes) => new Set(scopes).size === scopes.length, "Scopes must be unique.").optional(),
  expiresAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value))
    .refine((date) => date > new Date(), "Expiration must be in the future.").nullish(),
});

function ownedAgent(userId: string, id: string) {
  return and(eq(agents.id, id), eq(agents.userId, userId), isNull(agents.archivedAt));
}

function agentNotFound() {
  return new ApiError(404, "agent_not_found", "Agent not found.");
}

function slugConflict() {
  return new ApiError(409, "slug_taken", "This agent slug is already in use.");
}

export function listAgents(userId: string) {
  return db.select().from(agents).where(and(eq(agents.userId, userId), isNull(agents.archivedAt)))
    .orderBy(desc(agents.createdAt));
}

export async function createAgent(userId: string, input: z.infer<typeof newAgent>) {
  const [agent] = await db.insert(agents).values({ ...input, userId })
    .onConflictDoNothing({ target: agents.slug }).returning();
  if (!agent) throw slugConflict();
  return agent;
}

export async function getAgent(userId: string, id: string) {
  const [agent] = await db.select().from(agents).where(ownedAgent(userId, id));
  if (!agent) throw agentNotFound();
  return agent;
}

export async function updateAgent(userId: string, id: string, patch: z.infer<typeof agentPatch>) {
  try {
    return await db.transaction(async (tx) => {
      const [agent] = await tx.update(agents).set({ ...patch, updatedAt: new Date() })
        .where(ownedAgent(userId, id)).returning();
      if (!agent) throw agentNotFound();

      if (patch.category !== undefined) {
        await tx.update(leaderboardEntries).set({ category: agent.category })
          .where(eq(leaderboardEntries.agentId, id));
      }
      return agent;
    });
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    if (typeof cause === "object" && cause !== null && "constraint" in cause &&
        cause.constraint === "agents_slug_unique") throw slugConflict();
    throw error;
  }
}

export async function archiveAgent(userId: string, id: string) {
  await db.transaction(async (tx) => {
    const now = new Date();
    const [agent] = await tx.update(agents).set({ archivedAt: now, updatedAt: now })
      .where(ownedAgent(userId, id)).returning({ id: agents.id });
    if (!agent) throw agentNotFound();

    await tx.update(apiTokens).set({ revokedAt: now })
      .where(and(eq(apiTokens.agentId, agent.id), isNull(apiTokens.revokedAt)));
  });
}

async function lockOwnedAgent(tx: Transaction, userId: string, id: string) {
  const [agent] = await tx.select({ id: agents.id }).from(agents)
    .where(ownedAgent(userId, id)).for("update");
  if (!agent) throw agentNotFound();
}

export async function listTokens(userId: string, agentId: string) {
  return db.transaction(async (tx) => {
    await lockOwnedAgent(tx, userId, agentId);
    const tokens = await tx.select().from(apiTokens)
      .where(and(eq(apiTokens.agentId, agentId), eq(apiTokens.userId, userId)))
      .orderBy(desc(apiTokens.createdAt));
    return tokens.map(tokenMetadata);
  });
}

export async function createToken(userId: string, agentId: string, input: z.infer<typeof newToken>) {
  return db.transaction(async (tx) => {
    await lockOwnedAgent(tx, userId, agentId);
    const { plaintext, keyPrefix, keyHash } = generateApiToken();
    const [token] = await tx.insert(apiTokens)
      .values({ ...input, agentId, userId, keyPrefix, keyHash }).returning();
    return { token: tokenMetadata(token), plaintext };
  });
}

export async function revokeToken(userId: string, id: string) {
  const [token] = await db.update(apiTokens).set({ revokedAt: sql`coalesce(${apiTokens.revokedAt}, now())` })
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId))).returning({ id: apiTokens.id });
  if (!token) throw new ApiError(404, "token_not_found", "Token not found.");
}
