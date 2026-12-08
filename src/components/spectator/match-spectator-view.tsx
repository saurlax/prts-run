"use client";

import { cn } from "cn";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { EmptyState } from "@/components/prts/empty-state";
import { RelativeTime } from "@/components/prts/relative-time";
import { Badge } from "@/components/ui/badge";

import { ActionBattleLog, ActionLog } from "./action-battle-log";
import { difficultyTier, outcomeMeta, pad2, phaseLabel, toneClass } from "./format";
import { BondStrip, MatchHud, ModeBadge } from "./match-hud";
import { PlaybackControls, roundMarks, usePlaybackHotkeys } from "./playback-controls";
import { LegacyNoFramesPanel, MatchSummaryGrid, SandboxLockedPanel, SpectatorError, SpectatorSkeleton } from "./spectator-states";
import { TacticalBoardPanel } from "./tactical-board";
import type { BoardGeometryView, MatchMetaView, PlaybackSpeed, SpectatorFrameView, StepActionView } from "./types";

/** Base step interval at 1x. */
const STEP_MS = 900;
/** Ask for more frames when the playhead is this close to the end of the loaded window. */
const PREFETCH_MARGIN = 8;

const fallbackGeometry: BoardGeometryView = { rows: [9, 12], cols: [0, 10], tiles: [] };

/** Title row: back link to the run, match index, agent, outcome / tier badges. */
export function MatchHeader({ meta, now }: { meta: MatchMetaView; now?: number }) {
  const outcome = meta.outcome ? outcomeMeta(meta.outcome) : null;
  const verified = meta.verificationTier === "sandbox_verified";
  const agentHref = meta.agent.slug ? `/agents/${encodeURIComponent(meta.agent.slug)}` : null;
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 space-y-2 border-l-3 border-l-primary pl-3">
        {meta.runId ? (
          <Link href={`/runs/${meta.runId}`} className="inline-flex items-center gap-1 text-xs text-signal hover:underline">
            <ChevronLeft className="size-3.5" aria-hidden />返回评测详情
          </Link>
        ) : agentHref ? (
          <Link href={agentHref} className="inline-flex items-center gap-1 text-xs text-signal hover:underline">
            <ChevronLeft className="size-3.5" aria-hidden />返回 {meta.agent.name}
          </Link>
        ) : null}
        <p className="prts-micro" aria-hidden>MATCH {meta.runMatchIndex != null ? `${pad2(meta.runMatchIndex + 1)}${meta.runTotalMatches ? `/${pad2(meta.runTotalMatches)}` : ""}` : meta.kind === "practice" ? "PRACTICE" : "RANKED"}{meta.kind === "practice" && meta.seed != null ? ` // SEED ${meta.seed}` : ""}</p>
        <h1 className="text-[clamp(1.5rem,3vw,2rem)] font-extrabold">
          {meta.runMatchIndex != null ? `第 ${pad2(meta.runMatchIndex + 1)} 局` : meta.kind === "practice" ? "练习赛" : "排位对局"}
          {agentHref ? (
            <Link href={agentHref} className="ml-3 align-middle text-base font-semibold text-signal hover:underline">
              {meta.agent.name}
            </Link>
          ) : (
            <span className="ml-3 align-middle text-base font-semibold text-muted-foreground">{meta.agent.name}</span>
          )}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {meta.suite && <span className="inline-flex items-center gap-1.5">{difficultyTier[meta.suite.difficulty] && <span className="prts-tier" aria-hidden>{difficultyTier[meta.suite.difficulty]}</span>}{meta.suite.name}</span>}
          <Badge variant="outline">{meta.gameMode.toUpperCase()}</Badge>
          {verified ? <span className="prts-hex prts-hex--mint"><ShieldCheck className="size-3" aria-hidden />VERIFIED</span> : <Badge variant="outline">SELF-REPORTED</Badge>}
          {now != null && <span>开始于 <RelativeTime date={meta.startedAt} now={now} /></span>}
        </div>
      </div>
      {outcome ? (
        <div className={cn("border-2 px-3 py-1 text-right", toneClass[outcome.tone])}>
          <p className="font-display text-xl font-bold tracking-[.2em]">{outcome.en}</p>
          <p className="text-xs">{outcome.cn}</p>
        </div>
      ) : meta.access === "LIVE" ? <ModeBadge mode="LIVE" /> : null}
    </header>
  );
}

export type MatchSpectatorViewProps = {
  meta: MatchMetaView;
  /** Loaded frames, ordered by step. In LIVE the caller appends new frames as they arrive. */
  frames: SpectatorFrameView[];
  /** State of the caller's frame source. */
  status?: "ready" | "loading" | "error";
  error?: string | null;
  onRetry?: () => void;
  /** Start position (frame step). Defaults to the newest frame in LIVE, the first frame in REPLAY. */
  initialStep?: number;
  /** Fired when the shown step changes (e.g. to sync `?step=` in the URL). */
  onStepChange?: (step: number, followingLive: boolean) => void;
  /** Fired when the playhead nears the end of `frames` while `meta.frameCount` reports more. */
  onNeedMore?: () => void;
  /** Request time for relative timestamps (server-provided to keep SSR stable). */
  now?: number;
  showHeader?: boolean;
  className?: string;
};

/**
 * Single-match spectator: board + racks + playback on the left, HUD + bonds + log on the right.
 * Fetching / polling stays with the caller; this component only owns the playhead.
 */
export function MatchSpectatorView({
  meta, frames, status = "ready", error, onRetry, initialStep, onStepChange, onNeedMore, now, showHeader = true, className,
}: MatchSpectatorViewProps) {
  const live = meta.access === "LIVE";
  const [startedLive] = useState(live);
  const [following, setFollowing] = useState(live && initialStep == null);
  const [index, setIndex] = useState(() => Math.max(0, initialStep == null ? 0 : frames.findIndex((frame) => frame.step === initialStep)));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const last = Math.max(0, frames.length - 1);
  const current = following ? last : Math.min(index, last);
  const frame = frames[current];
  const hasMore = meta.frameCount > frames.length;
  const position = useRef({ current, last, live, hasMore });
  useEffect(() => { position.current = { current, last, live, hasMore }; });

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const { current: at, last: end, live: isLive, hasMore } = position.current;
      if (at < end) return setIndex(at + 1);
      if (hasMore) return;
      setPlaying(false);
      if (isLive) setFollowing(true);
    }, STEP_MS / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed]);

  const step = frame?.step;
  const followingLive = live && following;
  const stepChanged = useRef(onStepChange);
  useEffect(() => { stepChanged.current = onStepChange; });
  useEffect(() => { if (step != null) stepChanged.current?.(step, followingLive); }, [step, followingLive]);

  const needMore = current >= frames.length - PREFETCH_MARGIN && meta.frameCount > frames.length;
  useEffect(() => { if (needMore && status === "ready") onNeedMore?.(); }, [needMore, status, onNeedMore, frames.length]);

  function seek(target: number) {
    setFollowing(false);
    setIndex(Math.max(0, Math.min(target, last)));
  }
  const stepBy = (delta: -1 | 1) => { setPlaying(false); seek(current + delta); };
  function togglePlay() {
    if (live && following) return;
    if (!playing && current >= last && !hasMore) return;
    setFollowing(false);
    setIndex(current);
    setPlaying((value) => !value);
  }
  function jumpLive() { setPlaying(false); setFollowing(true); }

  const playable = (meta.access === "LIVE" || meta.access === "REPLAY") && frames.length > 0;
  usePlaybackHotkeys({ enabled: playable, onTogglePlay: togglePlay, onStep: stepBy });

  const header = showHeader && <MatchHeader meta={meta} now={now} />;
  const wrap = (body: ReactNode) => <div className={cn("space-y-5", className)}>{header}{body}</div>;

  if (meta.access === "SANDBOX_LOCKED") return wrap(<SandboxLockedPanel summary={meta.summary} />);
  if (meta.access === "LEGACY_NO_FRAMES") {
    const legacy = meta.legacyActions ?? [];
    return wrap(
      <LegacyNoFramesPanel summary={meta.summary}>
        {legacy.length > 0 && <div className="border border-line-2"><ActionLog actions={legacy} /></div>}
      </LegacyNoFramesPanel>,
    );
  }
  if (status === "error" && !frames.length) return wrap(<SpectatorError message={error} onRetry={onRetry} />);
  if (status === "loading" && !frames.length) return wrap(<SpectatorSkeleton />);
  if (!frame) {
    return wrap(
      <div className="prts-panel">
        <EmptyState label={live ? "AWAITING FIRST STEP" : "NO FRAMES"} labelCn={live ? "等待 Agent 首次决策" : "暂无帧数据"}>
          {live ? "对局已创建，Agent 提交第一步后棋盘将自动出现。" : "该对局没有可回放的帧。"}
        </EmptyState>
      </div>,
    );
  }

  const mode = live ? "LIVE" : "REPLAY";
  const actions = frames.flatMap((item) => (item.action ? [item.action] : [])) as StepActionView[];
  const highlights = frame.action?.intents.flatMap((intent) => intent.tiles ?? []) ?? [];
  const marks = roundMarks(frames);
  const seekStep = (target: number) => { setPlaying(false); seek(frames.findIndex((item) => item.step >= target)); };

  return wrap(
    <>
      {startedLive && !live && (
        <p role="status" className="prts-latch flex items-center gap-2 border border-primary/50 bg-primary/8 px-3 py-2 text-sm">
          <i className="size-2 rotate-45 bg-primary" aria-hidden />对局已结束，已切换为回放模式。
        </p>
      )}
      {status === "error" && <SpectatorError message={error} onRetry={onRetry} />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
        <MatchHud className="lg:col-start-2 lg:row-start-1" mode={mode} step={current} totalSteps={Math.max(meta.frameCount, frames.length)}
          round={frame.round} phase={frame.phase} lp={frame.lp} maxLp={frame.maxLp ?? meta.maxLp} funds={frame.funds} boss={frame.boss}
          decisionMs={frame.action?.decisionMs} inputTokens={frame.action?.inputTokens} outputTokens={frame.action?.outputTokens} />

        <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-span-3 lg:row-start-1">
          <section aria-label="战术沙盘" className="prts-panel space-y-3 p-3 sm:p-4">
            <span className="prts-sweep" aria-hidden />
            <header className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-extrabold">战术沙盘 <span className="prts-micro ml-1" aria-hidden>TACTICAL FIELD</span></h2>
              <span className="prts-micro tabular-nums">R{pad2(frame.round)} · {phaseLabel(frame.phase)} · {live && following ? "LIVE FEED" : `STEP ${frame.step + 1}`}</span>
            </header>
            <TacticalBoardPanel geometry={frame.geometry ?? meta.board ?? fallbackGeometry} units={frame.units} highlights={highlights}
              hand={frame.hand} temp={frame.temp} shop={frame.shop} deployCount={frame.deployCount} deployCap={frame.deployCap}
              label={`第 ${frame.round} 回合棋盘`} />
          </section>
          <PlaybackControls mode={mode} index={current} total={frames.length} playing={playing} speed={speed} following={following} hasMore={hasMore}
            marks={marks} currentRound={frame.round} onTogglePlay={togglePlay} onSeek={(target) => { setPlaying(false); seek(target); }}
            onStep={stepBy} onSpeedChange={setSpeed} onJumpLive={jumpLive} />
        </div>

        <BondStrip className="lg:col-start-2" bonds={frame.bonds} />
        <ActionBattleLog className="lg:col-start-2" actions={actions} currentStep={frame.step} battle={frame.lastBattle} onSelectStep={seekStep} />
      </div>
      {frame.phase === "RESULT" && meta.outcome && <section aria-label="结算指标" className="prts-panel p-4"><MatchSummaryGrid summary={meta.summary} /></section>}
    </>,
  );
}
