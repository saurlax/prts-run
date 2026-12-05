"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

import { useMotionAllowed, usePointerDepth } from "./use-motion";

const dustQuery = "(min-width: 768px) and (pointer: fine)";
const ridge = "0,106 98,93 166,99 251,63 306,83 392,55 466,75 568,35 648,67 726,50 828,78 930,47 1010,80 1124,62 1200,90";

export function PrtsBackdrop() {
  const pathname = usePathname();
  const auth = pathname === "/login" || pathname === "/register";
  const home = pathname === "/";
  const watermark = home ? "STRONGHOLD PROTOCOL" : auth ? "ALLIANCE" : pathname.startsWith("/console") ? "OPERATOR" : "REGULATION";
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const allowed = useMotionAllowed();
  const { resolvedTheme } = useTheme();
  usePointerDepth(root, allowed);

  useEffect(() => {
    if (!allowed || resolvedTheme !== "dark") return;
    const host = layer.current!;
    const backdrop = root.current!;
    const media = matchMedia(dustQuery);
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let dispose: (() => void) | undefined;

    function update() {
      dispose?.();
      dispose = undefined;
      if (!media.matches || connection?.saveData) return;

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      host.append(canvas);
      const context = ctx;
      const dust = Array.from({ length: 72 }, (_, i) => ({
        x: Math.random(), y: Math.random(), size: Math.random() < .7 ? 1 : 2,
        speed: .5 + Math.random() * .9, alpha: .12 + Math.random() * .3, seed: i,
      }));
      const crosses = Array.from({ length: 5 }, () => [Math.random(), Math.random()]);
      let width = 1;
      let height = 1;
      let count = 24;
      let timer = 0;
      let frame = 0;
      let last = 0;
      let elapsed = 0;
      let signalTime = -3;
      let beacon = 0;
      let px = 0;
      let py = 0;

      function size() {
        const dpr = Math.min(devicePixelRatio, 1.5);
        width = Math.max(1, host.clientWidth);
        height = Math.max(1, host.clientHeight);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        count = Math.max(24, Math.min(72, Math.floor(width * height / 22000)));
      }

      function draw(now: number) {
        frame = requestAnimationFrame(draw);
        if (last && now - last < 1000 / 30) return;
        const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
        last = now;
        elapsed += dt;
        if (elapsed - signalTime >= 3) {
          signalTime = elapsed;
          beacon = Math.floor(Math.random() * count);
        }

        context.clearRect(0, 0, width, height);
        px += ((Number(backdrop.style.getPropertyValue("--px")) * -7) - px) * .08;
        py += ((Number(backdrop.style.getPropertyValue("--py")) * -4) - py) * .08;
        context.save();
        context.translate(px, py);
        for (let i = 0; i < count; i++) {
          const dot = dust[i];
          dot.x = (dot.x - dt * 6 * dot.speed / width + 1) % 1;
          dot.y = (dot.y - dt * 4 * dot.speed / height + 1) % 1;
          const x = Math.round(dot.x * width + Math.sin(elapsed * .6 + dot.seed) * 4);
          const y = Math.round(dot.y * height);
          const flash = i === beacon ? Math.max(0, 1 - (elapsed - signalTime) / .4) : 0;
          context.fillStyle = "#4ED8AF";
          context.globalAlpha = Math.max(.9 * flash, dot.alpha * (.75 + .25 * Math.sin(elapsed * 1.3 + dot.seed)));
          context.fillRect(x, y, dot.size, dot.size);
          if (flash > 0) {
            const tail = context.createLinearGradient(x - 24, y, x, y);
            tail.addColorStop(0, "#4ED8AF00");
            tail.addColorStop(1, "#4ED8AF");
            context.fillStyle = tail;
            context.fillRect(x - 24, y, 24, 1);
          }
        }
        context.fillStyle = "#58675F";
        context.globalAlpha = .22;
        for (const [x, y] of crosses) {
          context.fillRect(x * width - 3, y * height, 7, 1);
          context.fillRect(x * width, y * height - 3, 1, 7);
        }
        context.restore();
      }

      function syncVisibility() {
        cancelAnimationFrame(frame);
        last = 0;
        if (!document.hidden) frame = requestAnimationFrame(draw);
      }

      size();
      const observer = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(size, 150);
      });
      observer.observe(document.documentElement);
      document.addEventListener("visibilitychange", syncVisibility);
      syncVisibility();
      dispose = () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        observer.disconnect();
        document.removeEventListener("visibilitychange", syncVisibility);
        canvas.remove();
      };
    }

    update();
    media.addEventListener("change", update);
    connection?.addEventListener("change", update);
    return () => {
      dispose?.();
      media.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
    };
  }, [allowed, resolvedTheme]);

  return (
    <div ref={root} className="prts-backdrop" aria-hidden="true">
      <div className="prts-backdrop-base prts-loop" />
      <div className="prts-backdrop-grid prts-depth" />
      <div className="prts-backdrop-type prts-depth">
        <span className="prts-watermark">{watermark}</span>
        <span className="prts-watermark prts-watermark-side">PRTS</span>
      </div>
      {(home || auth) && <div className="prts-backdrop-radar prts-radar prts-depth prts-loop" />}
      {auth && <>
        <div className="prts-target prts-loop"><span className="prts-micro">TARGET POINT</span></div>
        <svg className="prts-ridge" viewBox="0 0 1200 155" preserveAspectRatio="none">
          <defs><linearGradient id="ridge-fill" x2="0" y2="1"><stop stopColor="var(--primary)" stopOpacity=".12" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" /></linearGradient></defs>
          <polygon points={ridge + " 1200,155 0,155"} fill="url(#ridge-fill)" />
          <polyline points={ridge} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
          <polyline points={ridge} fill="none" stroke="currentColor" transform="translate(0 24)" opacity=".5" vectorEffect="non-scaling-stroke" />
        </svg>
        {[0, 1, 2, 3].map((i) => <span key={i} className="prts-cross prts-backdrop-cross" />)}
      </>}
      <div ref={layer} className="prts-backdrop-canvas" />
      <div className="prts-backdrop-noise" />
      <div className="prts-backdrop-vignette" />
    </div>
  );
}
