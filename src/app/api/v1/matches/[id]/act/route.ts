import { apiRoute, json, readId, readJson, type IdContext } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { replyEnvelope } from "@/lib/eval-engine";
import { actOnMatch } from "@/lib/evaluations";

export const POST = apiRoute(async (request: Request, context: IdContext) => {
  const identity = await authenticateBearerToken(request);
  const id = await readId(context);
  const reply = await readJson(request, replyEnvelope);
  return json({ match: await actOnMatch(identity, id, reply) });
});
