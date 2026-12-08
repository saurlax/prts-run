import { notFound } from "next/navigation";
import { z } from "zod";

import { MatchSpectatorView } from "@/components/spectator/match-spectator-view";
import { ApiError } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { getSpectatorFrameViewPage, getSpectatorMatch } from "@/lib/spectator";
import { toMatchMetaView } from "@/lib/spectator-view";
import { getRequestTime } from "@/lib/terminal-data";

import { MatchFeed } from "./match-feed";

export const metadata = { title: "对局观战" };

function readStep(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]*)$/.test(value)) return undefined;
  const step = Number(value);
  return step <= 2 ** 31 - 1 ? step : undefined;
}

async function loadMatch(id: string, operator: Awaited<ReturnType<typeof getOperator>>) {
  try {
    const detail = await getSpectatorMatch(operator, id);
    const page = detail.canSpectate && detail.hasFrames
      ? await getSpectatorFrameViewPage(operator, id, { afterStep: -1, limit: 200 })
      : null;
    const frames = page?.frames ?? [];
    const meta = page?.terminalMeta ?? toMatchMetaView(page
      ? { ...detail, frameCount: page.frameCount, hasFrames: page.frameCount > 0 } : detail);
    return { meta, frames, hasMore: page?.hasMore ?? false, nextAfterStep: page?.nextAfterStep ?? -1 };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
}

export default async function MatchPage({ params, searchParams }: PageProps<"/matches/[id]">) {
  const [{ id }, query, operator, now] = await Promise.all([params, searchParams, getOperator(), getRequestTime()]);
  if (!z.uuid().safeParse(id).success) notFound();
  const initial = await loadMatch(id, operator);
  const { meta } = initial;
  const playable = meta.access === "LIVE" || meta.access === "REPLAY";
  return <div className="prts-page-enter mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    {playable ? <MatchFeed key={id} initial={initial} requestedStep={readStep(query.step)} now={now} />
      : <MatchSpectatorView meta={meta} frames={[]} now={now} />}
  </div>;
}
