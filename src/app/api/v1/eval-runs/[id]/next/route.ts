import { apiRoute, json, readId, type IdContext } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { nextRankedMatch } from "@/lib/evaluations";

export const POST = apiRoute(async (request: Request, context: IdContext) => {
  const identity = await authenticateBearerToken(request, "eval:ranked");
  return json(await nextRankedMatch(identity, await readId(context)));
});
