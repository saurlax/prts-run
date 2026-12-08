import { connection } from "next/server";

import { apiRoute, json, readId, type IdContext } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { getSpectatorMatch } from "@/lib/spectator";

export const GET = apiRoute(async (_request: Request, context: IdContext) => {
  await connection();
  const id = await readId(context);
  return json(await getSpectatorMatch(await getOperator(), id));
});
