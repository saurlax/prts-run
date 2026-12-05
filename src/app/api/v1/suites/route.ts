import { connection } from "next/server";

import { apiRoute, json } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { listSuites } from "@/lib/evaluations";

export const GET = apiRoute(async (request: Request) => {
  await connection();
  await authenticateBearerToken(request);
  return json({ suites: await listSuites() });
});
