import { cn } from "cn";
import { Lock, Plus } from "lucide-react";
import Link from "next/link";

import { consoleHref, type ConsoleAgent } from "@/components/console/console-api";
import { CreateAgentDialog } from "@/components/console/create-agent-dialog";
import { BondRing } from "@/components/prts/bond-ring";
import { EmptyState } from "@/components/prts/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AgentList({ agents, selectedId, tokenCounts, username }: {
  agents: ConsoleAgent[]; selectedId?: string; tokenCounts: Map<string, number>; username: string;
}) {
  return (
    <section className="prts-panel prts-reveal min-w-0 self-start" aria-labelledby="agents-heading">
      <span className="prts-sweep" aria-hidden />
      <div className="flex min-h-12 items-center justify-between gap-2 border-b px-4 py-1">
        <h2 id="agents-heading" className="prts-micro">AGENTS <span className="prts-num">({agents.length})</span></h2>
        <CreateAgentDialog username={username} trigger={<Button size="sm"><Plus aria-hidden />新建</Button>} />
      </div>
      {agents.length ? (
        <ul role="list" className="grid gap-2 p-3 max-lg:max-h-[300px] max-lg:overflow-y-auto">
          {agents.map((agent, index) => {
            const selected = selectedId === agent.id;
            const count = tokenCounts.get(agent.id) ?? 0;
            return (
              <li key={agent.id} className="prts-panel prts-panel--cut-sm prts-panel--flat">
                <Link href={consoleHref(agent.slug)} scroll={false} aria-current={selected ? "true" : undefined}
                  className={cn("prts-brackets flex min-w-0 items-center gap-2 border-l-3 border-l-line-2 px-3 py-2 prts-seat", selected && "border-l-primary bg-primary/8")}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span aria-hidden className="prts-micro">AGENT {String(index + 1).padStart(2, "0")}</span>
                      <Badge variant="outline">{agent.category.toUpperCase()}</Badge>
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold">{agent.name}</div>
                    <div className="flex flex-wrap items-center gap-x-1 font-mono text-[11px] text-muted-foreground">
                      <span className="truncate">{agent.slug}</span><span>· {count} 个有效 Token</span>
                      {!agent.isPublic && <><Lock className="size-3 shrink-0" aria-hidden /><span className="sr-only">私有</span></>}
                    </div>
                  </div>
                  <BondRing segments={3} lit={count} tiers={[1, 2, 3]} />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState labelCn="暂无 Agent" actions={<CreateAgentDialog username={username} trigger={<Button size="sm">创建第一个 Agent</Button>} />}>
          尚未创建 Agent。Agent 是排行榜上的参赛身份，每个 Token 都绑定到一个 Agent。
        </EmptyState>
      )}
    </section>
  );
}
