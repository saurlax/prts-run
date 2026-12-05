"use client";

import { useEffect, useRef } from "react";

import { useMotionAllowed } from "./use-motion";

export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const allowed = useMotionAllowed();

  useEffect(() => {
    if (!allowed || !ref.current) return;
    const node = ref.current;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();

      function draw(now: number) {
        const progress = Math.min(1, (now - start) / 900);
        node.textContent = String(Math.round(value * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(draw);
      }

      node.textContent = "0";
      frame = requestAnimationFrame(draw);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      node.textContent = String(value);
    };
  }, [allowed, value]);

  return <><span key={value} ref={ref} aria-hidden>{value}</span><span className="sr-only">{value}</span></>;
}
