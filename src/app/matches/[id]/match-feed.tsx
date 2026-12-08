"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { MatchHeader, MatchSpectatorView } from "@/components/spectator/match-spectator-view";
import { SpectatorError, SpectatorSkeleton } from "@/components/spectator/spectator-states";
import type { MatchMetaView, SpectatorFrameView } from "@/components/spectator/types";
import type { SpectatorFrameViewPage } from "@/lib/spectator";

const pollMs = 1_500;
const limit = 200;

type Feed = {
  frames: SpectatorFrameView[];
  meta: MatchMetaView;
  hasMore: boolean;
  nextAfterStep: number;
};

export function MatchFeed({ initial, requestedStep, now }: { initial: Feed; requestedStep?: number; now: number }) {
  const router = useRouter();
  const { id } = initial.meta;
  const [feed, setFeed] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [accessLost, setAccessLost] = useState(false);
  const inFlight = useRef<AbortController | null>(null);
  const deferredPage = useRef(false);
  const cursor = useRef({ afterStep: initial.nextAfterStep, hasMore: initial.hasMore, allowed: true });
  const live = feed.meta.access === "LIVE";
  const seeking = requestedStep != null && feed.nextAfterStep < requestedStep && feed.hasMore;

  useEffect(() => () => {
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  const load = useCallback(async (poll = false) => {
    const { afterStep, hasMore, allowed } = cursor.current;
    if (!allowed || inFlight.current || (!poll && !hasMore)) return;
    if (document.hidden) {
      if (!poll) deferredPage.current = true;
      return;
    }
    deferredPage.current = false;
    const controller = new AbortController();
    inFlight.current = controller;
    try {
      const response = await fetch(`/api/matches/${id}/frames?afterStep=${afterStep}&limit=${limit}&view=1`,
        { signal: controller.signal, cache: "no-store" });
      if (controller.signal.aborted) return;
      if (response.status === 403 || response.status === 404) {
        cursor.current.allowed = false;
        setAccessLost(true);
        router.refresh();
        return;
      }
      if (!response.ok) throw new Error("无法读取对局帧，请稍后重试。");
      const page: SpectatorFrameViewPage = await response.json();
      if (controller.signal.aborted) return;
      cursor.current = { afterStep: page.nextAfterStep, hasMore: page.hasMore,
        allowed: page.terminalMeta == null };
      setFeed(current => {
        const newFrames = page.frames.filter(frame => frame.step > current.nextAfterStep);
        const maxLp = newFrames.at(-1)?.maxLp ?? current.meta.maxLp;
        const meta = page.terminalMeta
          ? { ...page.terminalMeta, board: page.terminalMeta.board ?? current.meta.board, maxLp }
          : { ...current.meta, frameCount: page.frameCount, maxLp };
        return { meta, frames: [...current.frames, ...newFrames],
          hasMore: page.hasMore, nextAfterStep: page.nextAfterStep };
      });
      setError(null);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : "无法读取对局帧，请稍后重试。");
      }
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  }, [id, router]);

  useEffect(() => {
    if (!live || error || accessLost) return;
    const poll = () => { void load(true); };
    const timer = window.setInterval(poll, pollMs);
    document.addEventListener("visibilitychange", poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [live, error, accessLost, load]);

  useEffect(() => {
    if (error || accessLost || (!seeking && !(live && feed.hasMore))) return;
    const catchUp = () => { void load(); };
    const timer = window.setTimeout(catchUp, 0);
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", catchUp);
    };
  }, [live, seeking, feed.hasMore, feed.nextAfterStep, error, accessLost, load]);

  useEffect(() => {
    const resume = () => { if (deferredPage.current && !document.hidden) void load(); };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [load]);

  const needMore = useCallback(() => { void load(); }, [load]);
  const retry = useCallback(() => { void load(live); }, [load, live]);
  const syncStep = useCallback((step: number, followingLive: boolean) => {
    const url = new URL(window.location.href);
    if (followingLive) {
      if (!url.searchParams.has("step")) return;
      url.searchParams.delete("step");
    } else {
      if (url.searchParams.get("step") === String(step)) return;
      url.searchParams.set("step", String(step));
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  if (accessLost) return <SpectatorError message="当前无法访问此对局。" onRetry={() => router.refresh()} />;
  if (seeking) {
    return <div className="space-y-5"><MatchHeader meta={feed.meta} now={now} />
      {error ? <SpectatorError message={error} onRetry={retry} /> : <SpectatorSkeleton />}
    </div>;
  }
  const initialStep = requestedStep == null ? undefined
    : (feed.frames.find(frame => frame.step >= requestedStep) ?? feed.frames.at(-1))?.step;
  return <MatchSpectatorView meta={feed.meta} frames={feed.frames} initialStep={initialStep} now={now}
    status={error ? "error" : "ready"} error={error} onRetry={retry} onStepChange={syncStep} onNeedMore={needMore} />;
}
