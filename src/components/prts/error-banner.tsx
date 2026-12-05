"use client";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";

export function ErrorBanner({ title, description, code, variant = "destructive" }: {
  title: string;
  description: string;
  code?: string;
  variant?: "destructive" | "warning";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const warning = variant === "warning";
  useEffect(() => {
    if (variant === "destructive") ref.current?.focus();
  }, [title, description, code, variant]);

  return (
    <div ref={ref} role="alert" tabIndex={-1} className={cn(
      "prts-error prts-hazard-edge flex gap-2 border py-2.5 pr-3 pl-4 text-sm",
      warning ? "border-hazard/50 bg-hazard/10 text-hazard-text" : "border-alert/40 bg-alert/10 text-alert-text",
    )}>
      <span className={cn("prts-hazard-strip", !warning && "prts-alert-stripe")} aria-hidden />
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {code
          ? <code className="mt-0.5 block font-mono text-xs wrap-anywhere">{code}</code>
          : <p className="prts-micro mt-0.5" aria-hidden>{warning ? "CAUTION" : "SIGNAL LOST"}</p>}
        <p className="mt-1 text-foreground">{description}</p>
      </div>
    </div>
  );
}
