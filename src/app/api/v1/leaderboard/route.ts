import { connection } from "next/server";

import { apiRoute, json, parseInput } from "@/lib/api-response";
import { getLeaderboard, leaderboardQuery } from "@/lib/evaluations";

export const GET = apiRoute(async (request: Request) => {
  await connection();
  const query = parseInput(leaderboardQuery, Object.fromEntries(new URL(request.url).searchParams));
  return json({ entries: await getLeaderboard(query) });
});
