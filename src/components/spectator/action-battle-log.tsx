"use client";

import { cn } from "cn";
import { Check, CircleDashed, Skull, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { EmptyState } from "@/components/prts/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { compactNumber, duration, pad2, phaseLabel } from "./format";
import type { BattleReportView, IntentView, StepActionView } from "./types";

const statusIcon: Record<IntentView["status"], { Icon: typeof Check; className: string; label: string }> = {
  ok: { Icon: Check, className: "text-primary", label: "已执行" },
  rejected: { Icon: X, className: "text-alert-text", label: "被拒绝" },
  pending: { Icon: CircleDashed, className: "text-muted-foreground", label: "待结算" },
};

/** Index of the action shown as current: the last action at or before `step`; none when `step` is absent. */
function currentActionIndex(actions: StepActionView[], step: number | null | undefined) {
  if (step == null) return -1;
  let found = -1;
  for (let i = 0; i < actions.length && actions[i].step <= step; i++) found = i;
  return found;
}

function ActionItem({ action, current, future, onSelect }: { action: StepActionView; current: boolean; future: boolean; onSelect?: (step: number) => void }) {
  const tokens = action.inputTokens != null || action.outputTokens != null;
  const body = (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
        <span className={cn("prts-num text-xs", current ? "text-primary" : "text-foreground")}>#{String(action.step + 1).padStart(3, "0")}</span>
        <span>R{pad2(action.round)} · {phaseLabel(action.phase)}</span>
        <span className="ml-auto prts-num">{duration(action.decisionMs)}{tokens && ` · ${compactNumber(action.inputTokens)}/${compactNumber(action.outputTokens)} tok`}</span>
      </div>
      {action.plan && <p className="mt-1 text-xs"><span className="prts-micro mr-1.5">PLAN</span>{action.plan}</p>}
      {action.intents.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {action.intents.map((intent, i) => {
            const { Icon, className, label } = statusIcon[intent.status];
            return (
              <li key={i} className="flex min-w-0 items-start gap-1.5 text-xs">
                <Icon className={cn("mt-0.5 size-3.5 shrink-0", className)} aria-label={label} />
                <span className="min-w-0">
                  <span className={cn(intent.status === "rejected" && "text-muted-foreground line-through decoration-alert/60")}>{intent.label}</span>
                  {intent.detail && <code className="ml-1.5 font-mono text-[10px] text-alert-text">{intent.detail}</code>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {action.note && <p className="mt-1 border-l-2 border-line-2 pl-2 text-xs text-muted-foreground italic">{action.note}</p>}
    </>
  );
  const frame = cn("block w-full border-l-2 px-3 py-2 text-left", current ? "border-l-primary bg-primary/8" : "border-l-transparent", future && "opacity-50");
  return (
    <li data-current={current || undefined} aria-current={current ? "step" : undefined}>
      {onSelect
        ? <button type="button" className={cn(frame, "hover:bg-surface-3 focus-visible:-outline-offset-2")} onClick={() => onSelect(action.step)}>{body}</button>
        : <div className={frame}>{body}</div>}
    </li>
  );
}

/** Decision log; the current step is highlighted and kept in view inside the list (never scrolls the page). */
export function ActionLog({ actions, currentStep, onSelectStep, className }: {
  actions: StepActionView[]; currentStep?: number | null; onSelectStep?: (step: number) => void; className?: string;
}) {
  const list = useRef<HTMLOListElement>(null);
  const current = currentActionIndex(actions, currentStep);

  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector<HTMLElement>("[data-current]");
    if (!box || !item) return;
    if (item.offsetTop < box.scrollTop || item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = item.offsetTop - box.clientHeight / 3;
    }
  }, [current]);

  if (!actions.length) return <EmptyState label="NO DECISIONS" labelCn="暂无决策记录">Agent 尚未提交任何操作。</EmptyState>;
  return (
    <ol ref={list} aria-label="操作流" className={cn("relative max-h-[28rem] divide-y divide-border overflow-y-auto [&>li]:[contain-intrinsic-size:auto_72px] [&>li]:[content-visibility:auto]", className)}>
      {actions.map((action, i) => (
        <ActionItem key={action.step} action={action} current={i === current} future={currentStep != null && action.step > currentStep} onSelect={onSelectStep} />
      ))}
    </ol>
  );
}

function StatBar({ value, max, fill, label }: { value: number; max: number; fill: string; label: string }) {
  return (
    <span className="block min-w-0" title={`${label} ${Math.round(value)}`}>
      <span className="prts-num block text-right text-[11px] leading-4">{compactNumber(value)}</span>
      <span className="block h-1 bg-line-2"><span className="block h-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: fill }} /></span>
    </span>
  );
}

/** Round battle report: kills, LP loss, leaks, per-unit damage / taken / heal bars. */
export function BattleReport({ battle, className }: { battle?: BattleReportView | null; className?: string }) {
  const [expanded, setExpanded] = useState(false);
  if (!battle) return <EmptyState label="NO BATTLE YET" labelCn="尚无战报">第一场作战结束后在此显示击杀、漏怪与单位输出。</EmptyState>;
  const max = {
    dmg: Math.max(1, ...battle.units.map((unit) => unit.dmg)),
    taken: Math.max(1, ...battle.units.map((unit) => unit.taken)),
    heal: Math.max(1, ...battle.units.map((unit) => unit.heal)),
  };
  const units = expanded ? battle.units : battle.units.slice(0, 8);
  const leaked = battle.leaks.reduce((sum, leak) => sum + leak.count, 0);

  return (
    <div className={cn("space-y-3 p-3", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-extrabold">第 {battle.round} 回合战报 <span className="prts-micro ml-1" aria-hidden>BATTLE REPORT</span></h4>
        {battle.boss && <span className="prts-hex">首领战</span>}
      </div>
      <dl className="grid grid-cols-3 gap-px border border-line-2 bg-line-2 text-center [&>div]:bg-surface-ink [&>div]:py-2">
        <div><dt className="prts-micro">KILLS</dt><dd className="prts-num mt-0.5 text-lg">{battle.killed}<span className="text-xs text-muted-foreground">/{battle.total}</span></dd></div>
        <div><dt className="prts-micro">LEAKS</dt><dd className={cn("prts-num mt-0.5 text-lg", leaked > 0 && "text-alert-text")}>{leaked}</dd></div>
        <div><dt className="prts-micro">LP</dt><dd className="prts-num mt-0.5 text-lg">{battle.lp}{battle.lpLoss > 0 && <span className="ml-1 text-xs text-alert-text">−{battle.lpLoss}</span>}</dd></div>
      </dl>
      {battle.total > 0 && (
        <div role="meter" aria-label="击杀率" aria-valuemin={0} aria-valuemax={battle.total} aria-valuenow={battle.killed}
          className="prts-segbar [--segs:20]" style={{ "--v": battle.killed / battle.total } as CSSProperties} />
      )}

      {battle.leaks.length > 0 && (
        <section aria-label="漏怪">
          <h5 className="prts-micro mb-1 text-alert-text">LEAKED</h5>
          <ul className="flex flex-wrap gap-1.5">
            {battle.leaks.map((leak) => (
              <li key={leak.enemyKey} className="inline-flex items-center gap-1 border border-alert/50 bg-alert/10 px-1.5 py-0.5 text-xs">
                <Skull className="size-3 text-alert-text" aria-hidden />{leak.name}
                <b className="prts-num">×{leak.count}</b>
                {leak.counted !== leak.count && <span className="text-muted-foreground">（计 {leak.counted}）</span>}
                {leak.gates?.length ? <span className="prts-num text-[10px] text-muted-foreground">{leak.gates.join("/")}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {battle.units.length > 0 && (
        <section aria-label="单位统计">
          <div className="mb-1 grid grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] gap-3 text-[10px]">
            <span className="prts-micro">UNIT</span>
            <span className="prts-micro text-right text-primary">DMG</span>
            <span className="prts-micro text-right text-risk">TAKEN</span>
            <span className="prts-micro text-right text-signal">HEAL</span>
          </div>
          <ul className="space-y-1.5">
            {units.map((unit, i) => (
              <li key={unit.uid ?? unit.id + i} className="grid grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] items-end gap-3 text-xs">
                <span className="flex min-w-0 items-center gap-1">
                  <span className={cn("truncate", unit.kind === "token" && "text-signal")}>{unit.name}</span>
                  {unit.kills > 0 && <span className="shrink-0 text-[10px] text-muted-foreground"><span className="prts-num">{unit.kills}</span>杀</span>}
                </span>
                <StatBar value={unit.dmg} max={max.dmg} fill="var(--primary)" label="输出" />
                <StatBar value={unit.taken} max={max.taken} fill="var(--risk)" label="承伤" />
                <StatBar value={unit.heal} max={max.heal} fill="var(--signal)" label="治疗" />
              </li>
            ))}
          </ul>
          {battle.units.length > 8 && (
            <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-2 text-xs text-signal hover:underline">
              {expanded ? "收起" : `展开全部 ${battle.units.length} 个单位`}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

export type ActionBattleLogProps = {
  actions: StepActionView[];
  currentStep?: number | null;
  battle?: BattleReportView | null;
  onSelectStep?: (step: number) => void;
  defaultTab?: "actions" | "battle";
  className?: string;
};

/** Tabbed panel: decision log and the latest battle report as of the current frame. */
export function ActionBattleLog({ actions, currentStep, battle, onSelectStep, defaultTab = "actions", className }: ActionBattleLogProps) {
  return (
    <section aria-label="操作流与战报" className={cn("prts-panel prts-panel--cut-sm min-w-0", className)}>
      <Tabs defaultValue={defaultTab} className="gap-0">
        <TabsList className="w-full">
          <TabsTrigger value="actions">操作流 · {actions.length}</TabsTrigger>
          <TabsTrigger value="battle">回合战报{battle ? ` · R${pad2(battle.round)}` : ""}</TabsTrigger>
        </TabsList>
        <TabsContent value="actions"><ActionLog actions={actions} currentStep={currentStep} onSelectStep={onSelectStep} /></TabsContent>
        <TabsContent value="battle"><BattleReport battle={battle} /></TabsContent>
      </Tabs>
    </section>
  );
}
