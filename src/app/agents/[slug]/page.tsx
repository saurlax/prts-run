import { notFound } from "next/navigation";
import { z } from "zod";

import { RunRefresh } from "@/app/runs/[id]/run-refresh";
import { AgentDetailView } from "@/components/spectator/agent-detail-view";
import { EVAL_RUN_STATUSES } from "@/db/schema";
import { ApiError } from "@/lib/api-response";
import { getOperator } from "@/lib/operator";
import { getSpectatorAgentBySlug } from "@/lib/spectator";
import { spectatorAgentSlug } from "@/lib/spectator-access";
import { toAgentDetailView } from "@/lib/spectator-view";
import { getRequestTime } from "@/lib/terminal-data";

export const metadata = { title: "Agent 详情" };

const pageSize = 20;
const suiteQuery = z.string().trim().min(1).max(160);
const statusQuery = z.enum(EVAL_RUN_STATUSES);
const pageQuery = z.string().regex(/^[1-9][0-9]*$/).transform(Number)
  .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / pageSize)));

export default async function AgentPage({ params, searchParams }: PageProps<"/agents/[slug]">) {
  const { slug } = await params;
  if (!spectatorAgentSlug.safeParse(slug).success) notFound();

  const [query, operator, now] = await Promise.all([searchParams, getOperator(), getRequestTime()]);
  const suiteId = suiteQuery.safeParse(query.suite).data;
  const status = statusQuery.safeParse(query.status).data;
  const page = pageQuery.safeParse(query.page).data ?? 1;
  const data = await getSpectatorAgentBySlug(operator, slug, {
    suiteId, status, limit: pageSize, offset: (page - 1) * pageSize,
  }).catch(error => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const view = toAgentDetailView(data, { suiteId: data.selectedSuiteId, status, page, availableSuites: data.availableSuites });
  return <div className="prts-page-enter mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    {(data.liveRuns.length > 0 || data.practices.some(match => match.status === "active")) && <RunRefresh />}
    <AgentDetailView data={view} now={now} />
  </div>;
}
