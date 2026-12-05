import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  // The console still validates the session before loading protected data.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login?next=/console", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: "/console" };
