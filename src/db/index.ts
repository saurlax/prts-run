import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

type DrizzleDB = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  prtsPgPool?: Pool;
  prtsDrizzleDb?: DrizzleDB;
};

function getConnectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }
  return url;
}

export function getPool(): Pool {
  if (!globalForDb.prtsPgPool) {
    const pool = new Pool({
      connectionString: getConnectionString(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on("error", (err) => {
      console.error("[db] idle postgres client error:", err.message);
    });
    globalForDb.prtsPgPool = pool;
  }
  return globalForDb.prtsPgPool;
}

export const db: DrizzleDB =
  globalForDb.prtsDrizzleDb ??
  drizzle(getPool(), {
    schema,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.prtsDrizzleDb = db;
}

export { schema };
