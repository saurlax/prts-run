import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { agents, apiTokens, users, type ApiToken, type ApiTokenScope } from "@/db/schema";
import { ApiError } from "@/lib/api-response";

const bearer = z.string().regex(/^Bearer (prts_live_[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048])$/i);
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export function generateApiToken() {
  const plaintext = `prts_live_${randomBytes(32).toString("base64url")}`;
  return { plaintext, keyPrefix: plaintext.slice(0, 16), keyHash: hashToken(plaintext) };
}

export function tokenMetadata({ keyHash, ...token }: ApiToken) {
  void keyHash;
  return token;
}

function invalidToken() {
  return new ApiError(401, "invalid_token", "A valid bearer token is required.");
}

function activeToken() {
  return and(isNull(apiTokens.revokedAt), or(isNull(apiTokens.expiresAt), gt(apiTokens.expiresAt, sql`now()`)));
}

export function requireScope(token: Pick<ApiToken, "scopes">, scope: ApiTokenScope) {
  if (!token.scopes.includes(scope)) {
    throw new ApiError(403, "insufficient_scope", `Required scope: ${scope}.`);
  }
}

export async function authenticateBearerToken(request: Request, requiredScope?: ApiTokenScope) {
  const header = bearer.safeParse(request.headers.get("authorization"));
  if (!header.success) throw invalidToken();

  const [identity] = await db
    .select({ token: apiTokens, agent: agents, user: { id: users.id } })
    .from(apiTokens)
    .innerJoin(agents, and(eq(agents.id, apiTokens.agentId), eq(agents.userId, apiTokens.userId)))
    .innerJoin(users, eq(users.id, apiTokens.userId))
    .where(and(eq(apiTokens.keyHash, hashToken(header.data.slice(7))), isNull(agents.archivedAt), activeToken()));

  if (!identity) throw invalidToken();
  if (requiredScope) requireScope(identity.token, requiredScope);

  const [used] = await db.update(apiTokens)
    .set({ lastUsedAt: sql`now()` })
    .where(and(eq(apiTokens.id, identity.token.id), activeToken()))
    .returning({ lastUsedAt: apiTokens.lastUsedAt });
  if (!used) throw invalidToken();

  return { ...identity, token: { ...tokenMetadata(identity.token), ...used } };
}

export type BearerIdentity = Awaited<ReturnType<typeof authenticateBearerToken>>;
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockBearerAgent(tx: Transaction, identity: BearerIdentity) {
  // Archive and match allocation acquire the agent lock before touching tokens.
  const [agent] = await tx.select().from(agents).where(and(
    eq(agents.id, identity.agent.id), eq(agents.userId, identity.user.id), isNull(agents.archivedAt),
  )).for("update");
  if (!agent) throw invalidToken();

  const [token] = await tx.select({ id: apiTokens.id }).from(apiTokens)
    .where(and(eq(apiTokens.id, identity.token.id), activeToken())).for("update");
  if (!token) throw invalidToken();
  return agent;
}
