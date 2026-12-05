import { apiRoute, readId, type IdContext } from "@/lib/api-response";
import { revokeToken } from "@/lib/console-agents";
import { requireSession } from "@/lib/session";

export const DELETE = apiRoute(async (_request: Request, context: IdContext) => {
  const { user } = await requireSession();
  await revokeToken(user.id, await readId(context));
  return new Response(null, { status: 204 });
});
