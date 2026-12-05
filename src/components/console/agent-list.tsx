import { cn } from "cn";
import { Lock, Plus } from "lucide-react";
import Link from "next/link";

import { consoleHref, type ConsoleAgent } from "@/components/console/console-api";
import { CreateAgentDialog } from "@/components/console/create-agent-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AgentList({ agents, selectedId, tokenCounts, username }: { agents: ConsoleAgent[]; selectedId?: string; tokenCounts: Map<string, number>; username: string }) {
  return (
    <section className="prts-frame min-w-0 self-start" aria-labelledby="agents-heading">
      <div className="flex h-12 items-center justify-between gap-2 border-b px-4">
        <h2 id="agents-heading" className="font-mono text-xs tracking-[0.14em]">AGENTS <span className="text-muted-foreground">({agents.length})</span></h2>
        <CreateAgentDialog username={username} trigger={<Button size="sm" className="h-8"><Plus aria-hidden />新建</Button>} />
      </div>
      {agents.length ? (
        <ul role="list" className="max-lg:max-h-[280px] max-lg:overflow-y-auto">
          {agents.map((agent) => (
            <li key={agent.id} className="border-b last:border-b-0">
              <Link href={consoleHref(agent.slug)} scroll={false} aria-current={selectedId === agent.id ? "true" : undefined} className={cn("flex min-w-0 flex-col gap-1 px-4 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring", selectedId === agent.id && "border-l-2 border-l-primary bg-accent pl-[14px] text-accent-foreground")}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{agent.name}</span><Badge variant="outline" className="font-mono text-[10px]">{agent.category.toUpperCase()}</Badge></div>
                <div className="flex min-w-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
                  <span className="truncate">{agent.slug}</span><span className="shrink-0">· {tokenCounts.get(agent.id) ?? 0} 个有效 Token</span>
                  {!agent.isPublic && <><Lock className="size-3 shrink-0" aria-hidden /><span className="sr-only">私有</span></>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3 px-4 py-10 text-center">
          <p className="text-sm">尚未创建 Agent。Agent 是排行榜上的参赛身份，每个 Token 都绑定到一个 Agent。</p>
          <CreateAgentDialog username={username} trigger={<Button size="sm" className="h-8">创建第一个 Agent</Button>} />
        </div>
      )}
    </section>
  );
}
