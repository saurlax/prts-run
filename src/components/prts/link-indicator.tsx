"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

export function LinkIndicator({ container, active }: { container: RefObject<HTMLElement | null>; active?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const bar = container.current;
    const indicator = ref.current;
    if (!bar || !indicator) return;
    const link = bar.querySelector<HTMLElement>("a[aria-current]");
    const measure = () => {
      indicator.style.setProperty("--indicator-left", (link?.offsetLeft ?? 0) + "px");
      indicator.style.setProperty("--indicator-width", (link?.offsetWidth ?? 0) + "px");
      indicator.hidden = !link;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    for (const item of bar.querySelectorAll("a")) observer.observe(item);
    return () => observer.disconnect();
  }, [active, container]);

  return <span ref={ref} className="prts-indicator prts-loop" aria-hidden data-indicator><i key={active} className="prts-latch" /></span>;
}
