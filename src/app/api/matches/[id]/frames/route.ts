import { connection } from "next/server";

import { apiRoute, json, readId, type IdContext } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { getSpectatorFrames, getSpectatorFrameViewPage, readSpectatorQuery, spectatorFramesRequest } from "@/lib/spectator";

export const GET = apiRoute(async (request: Request, context: IdContext) => {
  await connection();
  const id = await readId(context);
  const { view, ...query } = readSpectatorQuery(request, spectatorFramesRequest);
  const operator = await getOperator();
  return json(view ? await getSpectatorFrameViewPage(operator, id, query) : await getSpectatorFrames(operator, id, query));
});
