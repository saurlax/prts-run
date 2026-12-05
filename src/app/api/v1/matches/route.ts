import { apiRoute, json, readJson } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { createPracticeMatch, newPracticeMatch } from "@/lib/evaluations";

export const POST = apiRoute(async (request: Request) => {
  const identity = await authenticateBearerToken(request, "eval:practice");
  const input = await readJson(request, newPracticeMatch);
  return json({ match: await createPracticeMatch(identity, input) }, 201);
});
