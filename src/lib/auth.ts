import "server-only";

import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

import { authDatabase } from "@/db/auth-adapter";

const github = {
  clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
  clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
};

export function isGitHubAuthConfigured(): boolean {
  return Boolean(github.clientId && github.clientSecret);
}

export const auth = betterAuth({
  database: authDatabase,
  emailAndPassword: { enabled: false },
  socialProviders: isGitHubAuthConfigured() ? { github } : {},
  advanced: { cookies: { state: { attributes: { maxAge: 600 } } } },
  plugins: [nextCookies()],
});
