"use client";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";

export function ErrorBanner({ title, description, variant = "destructive" }: { title: string; description: string; variant?: "destructive" | "warning" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (variant === "destructive") ref.current?.focus();
  }, [title, description, variant]);

  return (
    <div ref={ref} role="alert" tabIndex={-1} className={cn(
      "flex gap-3 border border-l-2 px-3 py-2.5 text-sm",
      variant === "warning" ? "border-warning/50 border-l-warning bg-warning/10" : "border-destructive/40 border-l-destructive bg-destructive/10",
    )}>
      <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", variant === "warning" ? "text-warning" : "text-destructive")} aria-hidden />
      <div><p className={cn("font-medium", variant === "destructive" && "text-destructive")}>{title}</p><p className="mt-0.5 text-foreground/80">{description}</p></div>
    </div>
  );
}
