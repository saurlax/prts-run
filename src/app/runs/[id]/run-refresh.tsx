"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

export function RunRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (pending) return;
    const refresh = () => {
      if (!document.hidden) startTransition(() => router.refresh());
    };
    const timer = window.setInterval(refresh, 3_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pending, router, startTransition]);
  return null;
}
