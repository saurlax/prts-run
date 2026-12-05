import { apiRoute, json, readId, readJson, type IdContext } from "@/lib/api-response";
import { createToken, listTokens, newToken } from "@/lib/console-agents";
import { requireSession } from "@/lib/session";

export const GET = apiRoute(async (_request: Request, context: IdContext) => {
  const { user } = await requireSession();
  return json({ tokens: await listTokens(user.id, await readId(context)) });
});

export const POST = apiRoute(async (request: Request, context: IdContext) => {
  const { user } = await requireSession();
  const id = await readId(context);
  return json(await createToken(user.id, id, await readJson(request, newToken)), 201);
});
