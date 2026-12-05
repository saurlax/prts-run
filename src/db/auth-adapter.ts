import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { db, schema } from "./index";

export const authDatabase = drizzleAdapter(db, {
  provider: "pg",
  schema: {
    user: schema.users,
    session: schema.sessions,
    account: schema.accounts,
    verification: schema.verifications,
  },
  transaction: true,
});
