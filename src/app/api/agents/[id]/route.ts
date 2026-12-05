import { apiRoute, json, readId, readJson, type IdContext } from "@/lib/api-response";
import { agentPatch, archiveAgent, getAgent, updateAgent } from "@/lib/console-agents";
import { requireSession } from "@/lib/session";

export const GET = apiRoute(async (_request: Request, context: IdContext) => {
  const { user } = await requireSession();
  return json({ agent: await getAgent(user.id, await readId(context)) });
});

export const PATCH = apiRoute(async (request: Request, context: IdContext) => {
  const { user } = await requireSession();
  const id = await readId(context);
  return json({ agent: await updateAgent(user.id, id, await readJson(request, agentPatch)) });
});

export const DELETE = apiRoute(async (_request: Request, context: IdContext) => {
  const { user } = await requireSession();
  await archiveAgent(user.id, await readId(context));
  return new Response(null, { status: 204 });
});
