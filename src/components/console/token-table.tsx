"use client";

import { cn } from "cn";
import { Archive, Ban, Clock, KeyRound, Link2, Pencil } from "lucide-react";
import { useState } from "react";

import type { ConsoleAgent, ConsoleToken } from "@/components/console/console-api";
import { CheckboxField } from "@/components/console/console-fields";
import { ConfirmDialog } from "@/components/console/confirm-dialog";
import { CreateAgentDialog } from "@/components/console/create-agent-dialog";
import { IssueTokenDialog } from "@/components/console/issue-token-dialog";
import { EmptyState } from "@/components/prts/empty-state";
import { RelativeTime } from "@/components/prts/relative-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const columns = [
  ["NAME", ""], ["KEY", ""], ["SCOPES", "hidden md:table-cell"],
  ["LIMITS", "hidden xl:table-cell"], ["LAST USED", "hidden md:table-cell"],
  ["EXPIRES", "hidden lg:table-cell"], ["STATUS", ""], ["操作", ""],
] as const;

export function TokenTable({ agent, tokens, username, apiUrl, now }: { agent?: ConsoleAgent; tokens: ConsoleToken[]; username: string; apiUrl: string; now: number }) {
  const [showInactive, setShowInactive] = useState(false);
  const rows = tokens.map((token) => ({
    ...token,
    status: token.revokedAt ? "REVOKED" : token.expiresAt && new Date(token.expiresAt).getTime() <= now ? "EXPIRED" : "ACTIVE",
  })).filter(({ status }) => showInactive || status === "ACTIVE");

  function issueButton() {
    return agent && <IssueTokenDialog agent={agent} apiUrl={apiUrl} trigger={<Button size="sm" className="h-8"><KeyRound aria-hidden />签发 Token</Button>} />;
  }

  return (
    <section className="prts-panel prts-reveal min-w-0 self-start" aria-labelledby="tokens-heading">
      <span className="prts-sweep" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="prts-kicker">API TOKENS</p>
          <h2 id="tokens-heading" className="mt-1 truncate text-base font-semibold">{agent?.name ?? "Agent Token"}</h2>
          {agent && <p className="truncate font-mono text-xs text-muted-foreground">{agent.slug}</p>}
        </div>
        {agent && <div className="flex flex-wrap items-center gap-2">
          <CreateAgentDialog agent={agent} username={username} trigger={<Button variant="ghost" size="icon" aria-label="编辑 Agent"><Pencil aria-hidden /></Button>} />
          <ConfirmDialog title={`归档 Agent「${agent.name}」？`} description="归档将吊销此 Agent 的全部 Token，并从公开排行榜隐藏其成绩。此操作不可撤销。" action="归档" endpoint={`/api/agents/${agent.id}`} redirectTo="/console" trigger={<Button variant="ghost" size="icon" aria-label="归档 Agent"><Archive aria-hidden /></Button>} />
          <CheckboxField checked={showInactive} onChange={setShowInactive}>显示已失效</CheckboxField>
          {issueButton()}
        </div>}
      </div>
      {agent ? (
        <>
          <div className="flex gap-2 border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground"><Link2 className="size-4 shrink-0" aria-hidden />Token 严格绑定到此 Agent。通过它提交的所有对局与成绩都归属该 Agent，不能跨 Agent 使用。</div>
          {rows.length ? (
            <div className="overflow-x-auto overflow-y-hidden [&>[data-slot=table-container]]:overflow-visible" tabIndex={0} role="region" aria-label="Agent Token 列表">
              <Table>
                <TableCaption className="sr-only">{agent.name} 的 API Token</TableCaption>
                <TableHeader>
                  <TableRow>{columns.map(([label, display]) => <TableHead key={label} scope="col" className={cn("px-2", display)}>{label === "操作" ? <span className="sr-only">{label}</span> : label}</TableHead>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((token) => {
                    const active = token.status === "ACTIVE";
                    return (
                      <TableRow key={token.id} className={cn("h-10", !active && "text-muted-foreground")}>
                        <TableCell><span title={token.name} className={cn("block max-w-16 truncate font-medium sm:max-w-36", !active && "line-through")}>{token.name}</span></TableCell>
                        <TableCell className="prts-num px-1 py-1 text-xs sm:px-2">{token.keyPrefix}<span className="max-sm:block">••••••••</span></TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex flex-wrap gap-1" title={token.scopes.join(", ")}>
                            {token.scopes.slice(0, 2).map((scope) => <Badge key={scope} variant="outline" className="font-mono text-[10px]">{scope}</Badge>)}
                            {token.scopes.length > 2 && <Badge variant="outline" className="font-mono text-[10px]">+{token.scopes.length - 2}</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs tabular-nums xl:table-cell">{token.rateLimitRpm} rpm · {token.maxConcurrentMatches} 并发</TableCell>
                        <TableCell className="hidden text-xs md:table-cell">{token.lastUsedAt ? <RelativeTime date={token.lastUsedAt} now={now} /> : <span className="text-muted-foreground">从未使用</span>}</TableCell>
                        <TableCell className="hidden text-xs lg:table-cell">
                          {token.expiresAt ? <span className="inline-flex items-center gap-1">
                            {active && new Date(token.expiresAt).getTime() - now < 7 * 86_400_000 && <Clock className="size-3 text-hazard-text" aria-hidden />}
                            <RelativeTime date={token.expiresAt} now={now} />
                          </span> : "永不"}
                        </TableCell>
                        <TableCell className={cn("font-mono text-[11px] tracking-[0.12em]", active && "text-success", token.status === "REVOKED" && "text-alert-text")}>
                          <span className="inline-flex items-center gap-1">{active && <span className="prts-live prts-loop" aria-hidden />}{token.status}</span>
                        </TableCell>
                        <TableCell className="px-1 py-1">
                          {active && <ConfirmDialog title={`吊销 Token「${token.name}」？`} description={`${token.keyPrefix}•••• 将立即失效。使用它的进行中对局会在下一次请求时被拒绝。此操作不可撤销。`} action="吊销" endpoint={`/api/tokens/${token.id}`} trigger={<Button size="icon" variant="ghost" className="text-alert-text hover:text-alert-text" aria-label={`吊销 Token ${token.name}`}><Ban aria-hidden /></Button>} />}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : <EmptyState icon={<KeyRound className="size-5" aria-hidden />} labelCn="暂无 Token" actions={issueButton()}>此 Agent 还没有可用的 Token</EmptyState>}
        </>
      ) : <EmptyState>先在左侧创建一个 Agent</EmptyState>}
    </section>
  );
}
