import { randomInt } from "node:crypto";

import { config } from "dotenv";

import { evalSuites } from "./schema";

config({ path: [".env.local", ".env"], quiet: true });

const OFFICIAL_SUITES = [
  {
    id: "v3_1_1-solo-abyss-s1",
    name: "Season 1 · V3.1.1 Solo Abyss",
    gameVersion: "act3autochess@V3_1_1",
    difficulty: "ABYSS",
  },
  {
    id: "v3_1_1-solo-hard-s1",
    name: "Season 1 · V3.1.1 Solo Hard",
    gameVersion: "act3autochess@V3_1_1",
    difficulty: "HARD",
  },
  {
    id: "v2_2-solo-abyss-s1",
    name: "Season 1 · V2.2 Classic Solo Abyss",
    gameVersion: "act2autochess",
    difficulty: "ABYSS",
  },
] as const;

function generateSeeds(count: number): number[] {
  const seeds = new Set<number>();
  while (seeds.size < count) seeds.add(randomInt(1, 2 ** 31));
  return [...seeds];
}

async function main() {
  const { db, getPool } = await import("./index");

  try {
    // Suite IDs identify fixed seed batches. Re-running the seed script preserves them.
    await db.insert(evalSuites).values(OFFICIAL_SUITES.map((suite) => ({
      ...suite, gameMode: "solo", seeds: generateSeeds(20),
    }))).onConflictDoNothing({ target: evalSuites.id });

    console.log(`Ensured ${OFFICIAL_SUITES.length} official eval suites exist.`);
  } finally {
    await getPool().end();
  }
}

main().catch((error) => {
  console.error("Failed to seed database:", error);
  process.exitCode = 1;
});
