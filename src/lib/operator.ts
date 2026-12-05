import "server-only";

import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getSession } from "@/lib/session";

export const getOperator = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const { id, name, email, image } = session.user;
  const [profile] = await db.select({ username: users.username }).from(users).where(eq(users.id, id));
  return { id, name: profile?.username ?? name, email, image };
});
