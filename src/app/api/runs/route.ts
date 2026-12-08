import { connection } from "next/server";

import { apiRoute, json } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { listSpectatorRuns, readSpectatorQuery, spectatorRunsQuery } from "@/lib/spectator";

export const GET = apiRoute(async (request: Request) => {
  await connection();
  const query = readSpectatorQuery(request, spectatorRunsQuery);
  return json(await listSpectatorRuns(await getOperator(), query));
});
