"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { BondRing } from "@/components/prts/bond-ring";
import { HudPill } from "@/components/prts/hud-pill";
import { RookMark } from "@/components/prts/rook-mark";
import { SegDisplay } from "@/components/prts/seg-display";

import { useMotionAllowed, usePointerDepth } from "./use-motion";

const cell = 64;
const pitch = 72;
const left = 36;
const top = 20;
const center = (col: number, row: number) => [left + col * pitch + cell / 2, top + row * pitch + cell / 2];
const deployments = [[2, 1, "Ⅱ"], [5, 3, "Ⅰ"], [6, 3, "Ⅰ"], [3, 4, "Ⅲ"]] as const;
const grid = Array.from({ length: 40 }, (_, i) => [i % 8, Math.floor(i / 8)]);

function Cube({ col, row, enemy }: { col: number; row: number; enemy?: boolean }) {
  const [x, y] = center(col, row);
  return (
    <g transform={`translate(${x} ${y})`} className={enemy ? "prts-cube-enemy" : "prts-cube-home"}>
      <g className="prts-cube">
        {enemy ? <circle r="27" fill="none" className="prts-cube-pulse prts-loop" /> :
          <circle r="25" fill="none" className="prts-cube-ping prts-loop" />}
        <ellipse rx="31" ry="19" fill="currentColor" opacity=".09" />
        <g transform="translate(0 -13) scale(1 1.28)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M0-25 22-12V14L0 27-22 14V-12Z" fill="currentColor" fillOpacity=".12" />
          <path d="M-22-12 0 1 22-12M0 1V27M-22 14 0 1 22 14" fill="none" />
          {enemy ? <path d="M0-19 8-9H-8ZM0-16v3m0 1v1" fill="var(--surface-ink)" /> :
            <path d="m0-18 8 5-8 5-8-5Z" fill="currentColor" />}
        </g>
      </g>
    </g>
  );
}

function Board({ compact = false }: { compact?: boolean }) {
  const columns = compact ? 6 : 8;
  const rows = compact ? 4 : 5;
  const end = [0, rows - 1] as const;
  const start = [columns - 1, 0] as const;
  const route = [start, [start[0], 2], [1, 2], [1, end[1]], end] as const;
  const path = route.map(([c, r], i) => (i ? "L" : "M") + center(c, r).join(" ")).join(" ");
  const hazard = compact ? "board-hazard-compact" : "board-hazard";
  const width = compact ? 504 : 640;
  const height = compact ? 320 : 400;

  return (
    <svg className={compact ? "prts-board-svg prts-board-compact" : "prts-board-svg prts-board-wide"} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <pattern id={hazard} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#1D1F20" /><rect width="4" height="8" fill="var(--hazard)" />
        </pattern>
        <linearGradient id={hazard + "-scan"} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="var(--mint)" stopOpacity="0" />
          <stop offset=".58" stopColor="var(--mint)" stopOpacity=".25" />
          <stop offset=".61" stopColor="var(--mint)" stopOpacity=".65" />
          <stop offset="1" stopColor="var(--mint)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="prts-board-grid">
        {Array.from({ length: rows + 1 }, (_, r) => <path key={r} pathLength="1" style={{ "--i": r } as CSSProperties} d={`M20 ${16 + r * pitch}H${width - 24}`} />)}
        {Array.from({ length: columns + 1 }, (_, c) => <path key={c} pathLength="1" style={{ "--i": c } as CSSProperties} d={`M${32 + c * pitch} 4V${height - 12}`} />)}
      </g>
      {grid.filter(([c, r]) => c < columns && r < rows).map(([c, r]) => {
        const raised = (r === 1 && (c === 1 || c === 2)) || (r === 3 && c >= 3);
        const onRoute = (r === 2 && c >= 1) || (c === start[0] && r <= 2) || (c <= 1 && r === end[1]) || (c === 1 && r >= 2);
        const x = left + c * pitch;
        const y = top + r * pitch;
        return (
          <g key={`${c}-${r}`} transform={`translate(${x} ${y})`}>
            <g className="prts-board-tile" style={{ "--i": c + r } as CSSProperties}>
              <path d="M0 62H64V68H4L0 64Z" className="prts-tile-thickness" />
              <rect width={cell} height={cell} className={raised ? "prts-tile-raised" : onRoute ? "prts-tile-route" : "prts-tile-ground"} />
              {raised && <rect x="2" y="2" width="60" height="60" fill="none" stroke={`url(#${hazard})`} strokeWidth="4" opacity=".85" />}
              <path d="M5 13V5H13M51 59h8v-8" fill="none" stroke="var(--line-3)" opacity=".7" />
              {r === 1 && c === 4 && <path d="M9 9h46v46H9Z M9 9l46 46m0-46L9 55" stroke="var(--line-3)" fill="none" />}
            </g>
          </g>
        );
      })}
      <path d={path} className="prts-board-route-halo" />
      <path d={path} pathLength="1" className="prts-board-route-trace" />
      <path d={path} className="prts-board-route prts-loop" />
      <g className="prts-board-units">{[0, 1].map((i) => <rect key={i} x="-5" y="-5" width="10" height="10" className="prts-board-enemy prts-loop"
        style={{ offsetPath: `path("${path}")`, offsetDistance: i ? "70%" : "35%", "--i": i } as CSSProperties} />)}</g>
      <Cube col={start[0]} row={start[1]} enemy />
      <Cube col={end[0]} row={end[1]} />
      {deployments.filter(([c, r]) => c < columns && r < rows).map(([c, r, tier], i) => (
        <g key={tier + c} transform={`translate(${center(c, r).join(" ")})`}>
          <g className="prts-board-node" style={{ "--i": i } as CSSProperties}>
            <circle r="15" fill="none" stroke="var(--risk)" opacity=".8" />
            <circle r="12" fill="none" className="prts-node-ping prts-loop" />
            <path d="M0-8 8 0 0 8-8 0Z" fill="var(--primary)" />
            <rect x="-9" y="-32" width="18" height="16" fill="var(--foreground)" />
            <text y="-21" textAnchor="middle" fill="var(--background)" className="prts-num" fontSize="12">{tier}</text>
          </g>
        </g>
      ))}
      <rect className="prts-board-scan prts-loop" x="25" y="-8" width={width - 50} height="44" fill={`url(#${hazard}-scan)`} />
    </svg>
  );
}

export function TacticalBoardHero() {
  const ref = useRef<HTMLDivElement>(null);
  const allowed = useMotionAllowed();
  const [visible, setVisible] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [bondStep, setBondStep] = useState(0);
  usePointerDepth(ref, visible && allowed);

  useEffect(() => {
    const board = ref.current!;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && !document.hidden));
    observer.observe(board);
    function onVisibility() {
      if (document.hidden) setVisible(false);
      else {
        observer.unobserve(board);
        observer.observe(board);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!allowed || !visible) return;
    let countdown = 0;
    let bond = 0;
    const boot = window.setTimeout(() => {
      countdown = window.setInterval(() => setSeconds((time) => time + 1), 1000);
      function advance(step: number) {
        setBondStep(step);
        bond = window.setTimeout(() => advance((step + 1) % 7), step === 6 ? 2000 : 120);
      }
      advance(0);
    }, 2400);
    return () => {
      clearTimeout(boot);
      clearTimeout(bond);
      clearInterval(countdown);
    };
  }, [allowed, visible]);

  const timer = allowed ? 30 - seconds % 31 : 30;
  const lit = allowed ? bondStep : 3;
  return (
    <div ref={ref} role="presentation" aria-hidden="true" className="prts-board prts-panel" data-boot="1" data-paused={!visible || undefined}>
      <span className="prts-board-texture prts-halftone" />
      <span className="prts-board-index prts-micro">SIMULATION FIELD / 04</span>
      <div className="prts-board-hud"><HudPill combat={!allowed || Math.floor(seconds / 31) % 2 === 0} /></div>
      <div className="prts-board-clock">
        <div><SegDisplay key={timer} value={String(timer).padStart(2, "0")} /><span className="prts-micro">COUNTDOWN</span></div>
        <span className="prts-seg-vertical">{[4, 3, 2, 1, 0].map((index) => <i key={index} data-lit={timer > index * 6 || undefined} />)}</span>
      </div>
      <div className="prts-board-floor"><Board /><Board compact /></div>
      <div className="prts-board-fallback"><RookMark size="lg" /><BondRing lit={3} /></div>
      <div className="prts-board-bond">
        <BondRing lit={lit} animate={allowed && visible} />
        <div><b>盟约档位</b><span className="prts-micro">COVENANT {String(lit).padStart(2, "0")}/06</span></div>
      </div>
      <span className="prts-board-caption prts-micro">SIM PREVIEW // NOT LIVE DATA</span>
      <span className="prts-board-wash" />
    </div>
  );
}
