import { apiRoute, json, readJson } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { createRun, newRun } from "@/lib/evaluations";

export const POST = apiRoute(async (request: Request) => {
  const identity = await authenticateBearerToken(request, "eval:ranked");
  return json(await createRun(identity, await readJson(request, newRun)), 201);
});
