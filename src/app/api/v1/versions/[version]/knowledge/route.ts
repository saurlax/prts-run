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
  const pack = await evalEngine.knowledge(version, mode, difficulty);
  const tag = `"${pack.version}"`;
  const headers = {
    ETag: `W/${tag}`,
    "Cache-Control": "private, max-age=3600",
    Vary: "Authorization, Accept-Encoding",
  };
  const condition = request.headers.get("If-None-Match");
  const validators = condition?.match(/(?:W\/)?"[^"]*"/g);
  if (condition?.trim() === "*" || validators?.some((validator) => validator.replace(/^W\//, "") === tag)) {
    return new Response(null, { status: 304, headers });
  }
  return json(pack, 200, headers);
});
