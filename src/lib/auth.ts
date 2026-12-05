import "server-only";

import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import type { GithubOptions, GithubProfile } from "better-auth/social-providers";

import { authDatabase } from "@/db/auth-adapter";

const github: GithubOptions = {
  clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
  clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
  disableDefaultScope: true,
  scope: ["read:user"],
  async getUserInfo({ accessToken }) {
    if (!accessToken) return null;

    const response = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "prts-run",
      },
      redirect: "error",
    });
    if (!response.ok) return null;

    const profile: GithubProfile = await response.json();
    const id = String(profile.id);
    const email = typeof profile.email === "string" && profile.email.trim()
      ? profile.email
      : `${id}@users.noreply.github.com`;

    return {
      user: {
        name: profile.name || profile.login,
        email,
        emailVerified: false,
        image: profile.avatar_url,
      },
      data: { ...profile, id },
    };
  },
};

export function isGitHubAuthConfigured(): boolean {
  return Boolean(github.clientId && github.clientSecret);
}

export const auth = betterAuth({
  database: authDatabase,
  emailAndPassword: { enabled: false },
  socialProviders: isGitHubAuthConfigured() ? { github } : {},
  hooks: {
    before: createAuthMiddleware(async ({ path, body }) => {
      if ((path === "/sign-in/social" || path === "/link-social") && body?.provider === "github" && body.scopes?.length) {
        throw new APIError("BAD_REQUEST", { message: "GitHub OAuth scopes are set by the server." });
      }
    }),
  },
  advanced: { cookies: { state: { attributes: { maxAge: 600 } } } },
  plugins: [nextCookies()],
});
