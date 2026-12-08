import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/db";
import { agents } from "@/db/schema";
import { auth } from "@/lib/auth";
import { spectatorAgentSlug, spectatorAgentVisibility } from "@/lib/spectator-access";

export const config = { matcher: "/agents/:slug" };

function readSlug(path: string) {
  try {
    return spectatorAgentSlug.safeParse(decodeURIComponent(path.split("/")[2])).data;
  } catch (error) {
    if (error instanceof URIError) return undefined;
    throw error;
  }
}

// Cache Components commit the HTTP status when the page shell starts streaming.
export async function proxy(request: NextRequest) {
  const slug = readSlug(request.nextUrl.pathname);
  if (slug) {
    const session = await auth.api.getSession({ headers: request.headers, query: { disableRefresh: true } });
    const [agent] = await db.select({ id: agents.id }).from(agents)
      .where(spectatorAgentVisibility(session?.user ?? null, slug));
    if (agent) return NextResponse.next();
  }
  return new NextResponse("Agent 不存在或不可查看。", {
    status: 404,
    headers: { "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
}
