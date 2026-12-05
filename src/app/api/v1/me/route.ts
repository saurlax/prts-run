import { connection } from "next/server";

import { apiRoute, json } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";

export const GET = apiRoute(async (request: Request) => {
  await connection();
  const { agent, token } = await authenticateBearerToken(request);
  return json({ agent, token });
});
