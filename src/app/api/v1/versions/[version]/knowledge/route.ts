import { connection } from "next/server";
import { z } from "zod";

import { DIFFICULTIES, GAME_MODES } from "@/db/schema";
import { apiRoute, json, parseInput } from "@/lib/api-response";
import { authenticateBearerToken } from "@/lib/api-tokens";
import { evalEngine } from "@/lib/eval-engine";

const query = z.strictObject({
  mode: z.enum(GAME_MODES).default("solo"),
  difficulty: z.enum(DIFFICULTIES).default("NORMAL"),
});

export const GET = apiRoute(async (request: Request, context: { params: Promise<{ version: string }> }) => {
  await connection();
  await authenticateBearerToken(request);
  const version = parseInput(z.string().min(1).max(160), (await context.params).version);
  const { mode, difficulty } = parseInput(query, Object.fromEntries(new URL(request.url).searchParams));
  return json(await evalEngine.knowledge(version, mode, difficulty), 200, {
    "Cache-Control": "private, max-age=3600",
    Vary: "Authorization",
  });
});
