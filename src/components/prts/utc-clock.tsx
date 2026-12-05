"use client";

import { useSyncExternalStore } from "react";

import { SegDisplay } from "./seg-display";

function subscribe(update: () => void) {
  const timer = window.setInterval(update, 1000);
  return () => window.clearInterval(timer);
}

export function UtcClock() {
  const time = useSyncExternalStore(subscribe, () => new Date().toISOString().slice(11, 19), () => "--:--:--");
  return <span className="prts-clock"><span className="sr-only">UTC 时间</span><span aria-hidden><SegDisplay value={time} /> UTC</span></span>;
}
