import { apiRoute, json, readJson } from "@/lib/api-response";
import { createAgent, listAgents, newAgent } from "@/lib/console-agents";
import { requireSession } from "@/lib/session";

export const GET = apiRoute(async () => {
  const { user } = await requireSession();
  return json({ agents: await listAgents(user.id) });
});

export const POST = apiRoute(async (request: Request) => {
  const { user } = await requireSession();
  const input = await readJson(request, newAgent);
  return json({ agent: await createAgent(user.id, input) }, 201);
});
