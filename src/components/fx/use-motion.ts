"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";

export const motionPreference = "(prefers-reduced-motion: reduce)";
const precisePointer = "(min-width: 768px) and (pointer: fine)";
const noMotionOnServer = () => false;

function subscribe(callback: () => void) {
  const preference = matchMedia(motionPreference);
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributeFilter: ["data-motion"] });
  preference.addEventListener("change", callback);
  return () => {
    observer.disconnect();
    preference.removeEventListener("change", callback);
  };
}

export function useMotionAllowed() {
  return useSyncExternalStore(subscribe, () =>
    !matchMedia(motionPreference).matches && document.documentElement.dataset.motion !== "off", noMotionOnServer);
}

export function usePointerDepth(ref: RefObject<HTMLElement | null>, allowed: boolean, query = precisePointer) {
  useEffect(() => {
    if (!allowed || !ref.current) return;
    const element = ref.current;
    const media = matchMedia(query);
    let frame = 0;
    let x = 0;
    let y = 0;

    function write() {
      frame = 0;
      element.style.setProperty("--px", String(x));
      element.style.setProperty("--py", String(y));
    }

    function move(event: PointerEvent) {
      x = Math.max(-1, Math.min(1, 2 * event.clientX / innerWidth - 1));
      y = Math.max(-1, Math.min(1, 2 * event.clientY / innerHeight - 1));
      if (!frame) frame = requestAnimationFrame(write);
    }

    function update() {
      window.removeEventListener("pointermove", move);
      if (media.matches) window.addEventListener("pointermove", move, { passive: true });
      else reset();
    }

    function reset() {
      cancelAnimationFrame(frame);
      x = y = 0;
      write();
    }

    update();
    media.addEventListener("change", update);
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      media.removeEventListener("change", update);
      reset();
    };
  }, [allowed, query, ref]);
}
