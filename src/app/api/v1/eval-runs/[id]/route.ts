import { connection } from "next/server";

import { apiRoute, json, readId, type IdContext } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { getRun } from "@/lib/evaluations";

export const GET = apiRoute(async (request: Request, context: IdContext) => {
  await connection();
  const identity = await authenticateBearerToken(request, "eval:ranked");
  return json(await getRun(identity, await readId(context)));
});
