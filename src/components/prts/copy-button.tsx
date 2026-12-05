"use client";

import { cn } from "cn";
import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [status, setStatus] = useState<"COPY" | "COPIED" | "FAILED">("COPY");
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("COPIED");
    } catch {
      setStatus("FAILED");
    }
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setStatus("COPY"), 2_000);
  }

  const Icon = status === "COPIED" ? Check : status === "FAILED" ? X : Copy;
  return (
    <>
      <Button type="button" size="xs" variant="ghost" onClick={copy} className={cn("min-h-8 font-display", status === "COPIED" && "text-success", status === "FAILED" && "text-alert-text", className)}>
        <Icon key={status} className={status === "COPIED" ? "prts-latch" : undefined} aria-hidden />{status === "COPIED" ? "已复制 / COPIED" : status}
      </Button>
      <span aria-live="polite" className="sr-only">{status === "COPIED" ? "已复制" : status === "FAILED" ? "复制失败" : ""}</span>
    </>
  );
}
