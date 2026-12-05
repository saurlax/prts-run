import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { db, schema } from "@/db";

const github = {
  clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
  clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
};

export function isGitHubAuthConfigured(): boolean {
  return Boolean(github.clientId && github.clientSecret);
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
    transaction: true,
  }),
  emailAndPassword: { enabled: true },
  socialProviders: isGitHubAuthConfigured() ? { github } : {},
  plugins: [nextCookies()],
});
