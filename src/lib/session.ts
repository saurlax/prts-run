import "server-only";

import { headers } from "next/headers";

import { ApiError } from "@/lib/api-response";
import { auth } from "@/lib/auth";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireSession() {
  const session = await getSession();
  if (!session) throw new ApiError(401, "unauthorized", "Sign in to continue.");
  return session;
}
