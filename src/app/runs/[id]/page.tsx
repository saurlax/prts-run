import { notFound } from "next/navigation";
import { z } from "zod";

import { RunDetailView } from "@/components/spectator/run-detail-view";
import { ApiError } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { getSpectatorRun } from "@/lib/spectator";
import { toRunDetailView } from "@/lib/spectator-view";
import { getRequestTime } from "@/lib/terminal-data";

import { RunRefresh } from "./run-refresh";

export const metadata = { title: "评测详情" };

export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const [{ id }, operator, now] = await Promise.all([params, getOperator(), getRequestTime()]);
  if (!z.uuid().safeParse(id).success) notFound();

  const detail = await getSpectatorRun(operator, id).catch(error => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const run = toRunDetailView(detail);
  return <div className="prts-page-enter mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    {run.status === "running" && <RunRefresh />}
    <RunDetailView run={run} now={now} />
  </div>;
}
