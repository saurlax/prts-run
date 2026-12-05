import { redirect } from "next/navigation";

import { loginDestination } from "@/lib/login-destination";

export function GET(request: Request) {
  const destinations = new URL(request.url).searchParams.getAll("next");
  const next = loginDestination(destinations.length === 1 ? destinations[0] : destinations);
  redirect(next ? `/login?${new URLSearchParams({ next })}` : "/login");
}
