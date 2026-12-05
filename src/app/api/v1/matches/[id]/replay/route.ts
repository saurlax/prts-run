import { connection } from "next/server";

import { apiRoute, json, readId, type IdContext } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { getReplay } from "@/lib/evaluations";

export const GET = apiRoute(async (request: Request, context: IdContext) => {
  await connection();
  const identity = request.headers.has("authorization") ? await authenticateBearerToken(request) : undefined;
  return json(await getReplay(await readId(context), identity));
});
