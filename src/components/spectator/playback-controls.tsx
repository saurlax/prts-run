"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight, Pause, Play, Radio } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import { Button } from "@/components/ui/button";

import { pad2 } from "./format";
import type { PlaybackMode, PlaybackSpeed } from "./types";

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export type RoundMark = { round: number; index: number };

/** First frame index of every round, from frames ordered by step. */
export function roundMarks(frames: ReadonlyArray<{ round: number }>): RoundMark[] {
  const marks: RoundMark[] = [];
  frames.forEach((frame, index) => {
    if (!marks.length || marks[marks.length - 1].round !== frame.round) marks.push({ round: frame.round, index });
  });
  return marks;
}

const interactive = "input, textarea, select, button, a, [role='button'], [contenteditable='true'], [role='slider'], [role='tab']";

/** Space = play/pause, ← / → = step. Ignored while focus is on a control, so native keys keep working. */
export function usePlaybackHotkeys({ enabled = true, onTogglePlay, onStep }: { enabled?: boolean; onTogglePlay: () => void; onStep: (delta: -1 | 1) => void }) {
  const handlers = useRef({ onTogglePlay, onStep });
  useEffect(() => { handlers.current = { onTogglePlay, onStep }; });
  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest(interactive)) return;
      if (event.key === " ") handlers.current.onTogglePlay();
      else if (event.key === "ArrowLeft") handlers.current.onStep(-1);
      else if (event.key === "ArrowRight") handlers.current.onStep(1);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

export type PlaybackControlsProps = {
  mode: PlaybackMode;
  /** Current frame index (0-based). */
  index: number;
  total: number;
  playing: boolean;
  speed: PlaybackSpeed;
  /** LIVE only: the view is pinned to the newest frame. */
  following?: boolean;
  hasMore?: boolean;
  marks: RoundMark[];
  currentRound: number;
  onTogglePlay: () => void;
  onSeek: (index: number) => void;
  onStep: (delta: -1 | 1) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onJumpLive?: () => void;
  className?: string;
};

function Kbd({ children }: { children: string }) {
  return <kbd className="inline-grid min-w-5 place-items-center border border-line-2 bg-surface-ink px-1 font-display text-[10px] text-foreground">{children}</kbd>;
}

/** Play/pause, speed, step, round-marked scrubber and round chips; LIVE adds following state and "back to live". */
export function PlaybackControls({
  mode, index, total, playing, speed, following = false, hasMore = false, marks, currentRound,
  onTogglePlay, onSeek, onStep, onSpeedChange, onJumpLive, className,
}: PlaybackControlsProps) {
  const last = Math.max(0, total - 1);
  const live = mode === "LIVE";
  const pinned = live && following;
  const chips = useRef<HTMLDivElement>(null);
  const progress = last ? index / last : 1;

  useEffect(() => {
    // Scroll only the chip row; scrollIntoView would also scroll the page during playback.
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>("[aria-current='true']");
    if (!row || !chip) return;
    if (chip.offsetLeft < row.scrollLeft || chip.offsetLeft + chip.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = chip.offsetLeft - row.clientWidth / 2 + chip.offsetWidth / 2;
    }
  }, [currentRound]);

  return (
    <section aria-label="回放控制" className={cn("prts-panel prts-panel--cut-sm prts-panel--flat space-y-2.5 p-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="icon" variant="outline" aria-label="上一步" disabled={index <= 0} onClick={() => onStep(-1)}><ChevronLeft /></Button>
        <Button type="button" size="icon" variant={pinned ? "outline" : "default"} aria-label={playing ? "暂停" : "播放"} aria-pressed={playing}
          disabled={pinned || (!playing && index >= last && !hasMore)} onClick={onTogglePlay}>
          {playing ? <Pause /> : <Play />}
        </Button>
        <Button type="button" size="icon" variant="outline" aria-label="下一步" disabled={index >= last} onClick={() => onStep(1)}><ChevronRight /></Button>

        <div role="radiogroup" aria-label="播放倍速" className="ml-1 flex border border-line-2">
          {PLAYBACK_SPEEDS.map((value) => (
            <button key={value} type="button" role="radio" aria-checked={speed === value} onClick={() => onSpeedChange(value)}
              className={cn("h-8 min-w-10 px-1.5 font-display text-[11px] font-semibold tracking-[.08em] text-muted-foreground hover:text-foreground focus-visible:-outline-offset-2 max-sm:h-10",
                speed === value && "bg-surface-2 text-primary")}>
              {value}x
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {live && (pinned ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-primary" aria-live="polite"><i className="prts-live prts-loop" aria-hidden />实时跟随中</span>
          ) : (
            <Button type="button" size="sm" onClick={onJumpLive} className="prts-latch"><Radio aria-hidden />回到实时</Button>
          ))}
        </div>
      </div>

      <div className="relative pt-1">
        <input type="range" min={0} max={last} step={1} value={Math.min(index, last)} disabled={total <= 1}
          aria-label="回放进度" aria-valuetext={`第 ${index + 1} 步，共 ${total} 步，第 ${currentRound} 回合`}
          onChange={(event) => onSeek(Number(event.target.value))}
          className="prts-scrub w-full" style={{ "--p": progress } as CSSProperties} />
        <div aria-hidden className="pointer-events-none absolute inset-x-[7px] top-[calc(50%+6px)] h-1.5">
          {last > 0 && marks.map((mark) => (
            <i key={mark.round} className={cn("absolute top-0 h-1.5 w-px", mark.index <= index ? "bg-primary" : "bg-line-3")} style={{ left: `${(mark.index / last) * 100}%` }} />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="prts-micro shrink-0">ROUND</span>
        <div ref={chips} className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto pb-0.5" role="group" aria-label="按回合跳转">
          {marks.map((mark) => (
            <button key={mark.round} type="button" aria-current={mark.round === currentRound ? "true" : undefined} aria-label={`跳到第 ${mark.round} 回合`}
              onClick={() => onSeek(mark.index)}
              className={cn("h-6 shrink-0 border border-line-2 px-1.5 font-display text-[10px] font-semibold tabular-nums text-muted-foreground hover:border-line-3 hover:text-foreground focus-visible:-outline-offset-2 max-sm:h-9 max-sm:px-2.5",
                mark.round === currentRound && "border-primary bg-primary/10 text-primary")}>
              R{pad2(mark.round)}
            </button>
          ))}
        </div>
      </div>

      <p className="hidden items-center gap-3 text-[11px] text-muted-foreground md:flex" aria-hidden>
        <span className="inline-flex items-center gap-1"><Kbd>Space</Kbd>播放 / 暂停</span>
        <span className="inline-flex items-center gap-1"><Kbd>←</Kbd><Kbd>→</Kbd>单步</span>
        {live && !pinned && <span className="text-primary">已脱离实时 · 新帧仍在后台接收</span>}
      </p>
    </section>
  );
}
