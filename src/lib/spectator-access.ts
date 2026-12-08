import { and, eq, isNull, or, type Column, type SQL } from "drizzle-orm";
import { z } from "zod";

import { agents } from "@/db/schema";

type Viewer = { id: string } | null;
export const spectatorAgentSlug = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
type Subject = {
  userId: string; kind: string; verificationTier: string | null;
  agent: { isPublic: boolean; archivedAt: Date | null } | null;
};

export function isSpectatorTier(verificationTier: string | null) {
  return verificationTier !== "sandbox_verified";
}

export function spectatorAccess(viewer: Viewer, subject: Subject) {
  const owner = viewer?.id === subject.userId;
  const visible = owner || (subject.kind === "ranked" &&
    subject.agent?.isPublic === true && subject.agent.archivedAt === null);
  const canSpectate = visible && isSpectatorTier(subject.verificationTier);
  return {
    visible,
    canSpectate,
    canSeeSeed: canSpectate && owner && subject.kind === "practice",
    spectateReason: canSpectate ? null : visible ? "sandbox_verified" as const : "not_visible" as const,
  };
}

// SQL equivalent of the visibility rule, so private rows never enter a public page of results.
export function spectatorVisibility(viewer: Viewer, owner: Column, ranked?: SQL) {
  const publicRanked = and(ranked, eq(agents.isPublic, true), isNull(agents.archivedAt));
  return or(viewer ? eq(owner, viewer.id) : undefined, publicRanked);
}

export function spectatorAgentVisibility(viewer: Viewer, slug: string) {
  return and(eq(agents.slug, slug), spectatorVisibility(viewer, agents.userId));
}
