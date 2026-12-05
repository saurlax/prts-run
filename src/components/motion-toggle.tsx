"use client";

import { Pause, Play } from "lucide-react";

import { motionPreference, useMotionAllowed } from "@/components/fx/use-motion";
import { Button } from "@/components/ui/button";

export function MotionToggle() {
  const allowed = useMotionAllowed();

  function toggle() {
    if (matchMedia(motionPreference).matches) return;
    const value = allowed ? "off" : "on";
    document.documentElement.dataset.motion = value;
    try {
      localStorage.setItem("prts-motion", value);
    } catch {
      // The current document still honors the setting when storage is blocked.
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" className="prts-motion-toggle"
      aria-pressed={allowed} aria-label={allowed ? "动效：开" : "动效：关"} title={allowed ? "暂停动效" : "播放动效"} onClick={toggle}>
      {allowed ? <Pause aria-hidden /> : <Play aria-hidden />}
    </Button>
  );
}
