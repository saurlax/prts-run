import { cn } from "cn";
import { Castle, Coffee, Coins, Cpu, Swords, Timer } from "lucide-react";
import type { CSSProperties } from "react";

import { BondRing } from "@/components/prts/bond-ring";
import { SegDisplay } from "@/components/prts/seg-display";

import { bondIsActive, compactNumber, duration, isCombatPhase, pad2, percent, phaseLabel } from "./format";
import type { BondStatusView, BossStatusView, PhaseCode, PlaybackMode } from "./types";

/** LIVE (pulsing mint diamond) / REPLAY badge. */
export function ModeBadge({ mode, className }: { mode: PlaybackMode; className?: string }) {
  return mode === "LIVE" ? (
    <span className={cn("inline-flex h-6 items-center gap-2 border border-primary bg-primary/10 px-2 font-display text-[11px] font-bold tracking-[.2em] text-primary", className)}>
      <i className="prts-live prts-loop" aria-hidden />LIVE<span className="sr-only">直播中</span>
    </span>
  ) : (
    <span className={cn("inline-flex h-6 items-center gap-2 border border-line-2 px-2 font-display text-[11px] font-bold tracking-[.2em] text-muted-foreground", className)}>
      <i className="size-2 rotate-45 border border-current" aria-hidden />REPLAY<span className="sr-only">回放</span>
    </span>
  );
}

export type MatchHudProps = {
  mode: PlaybackMode;
  step: number;
  totalSteps: number;
  round: number;
  phase: PhaseCode;
  lp: number;
  maxLp?: number | null;
  funds: number;
  boss?: BossStatusView | null;
  decisionMs?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  className?: string;
};

/** Match HUD: mode, step, round/phase pill, LP, funds, boss pool, decision cost. */
export function MatchHud({ mode, step, totalSteps, round, phase, lp, maxLp, funds, boss, decisionMs, inputTokens, outputTokens, className }: MatchHudProps) {
  const combat = isCombatPhase(phase);
  const PhaseIcon = combat ? Swords : Coffee;
  const lpMax = maxLp || 30;
  const lpLow = lp <= lpMax * 0.25;
  const tokens = inputTokens != null || outputTokens != null;

  return (
    <section aria-label="对局状态" className={cn("prts-panel prts-panel--cut-sm space-y-3 p-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <ModeBadge mode={mode} />
        <span className="prts-micro tabular-nums">STEP <b className="prts-num text-foreground">{String(step + 1).padStart(3, "0")}</b> / {String(totalSteps).padStart(3, "0")}</span>
      </div>

      <div className="prts-hud-pill w-fit max-w-full">
        <span>回合 <b className="prts-tier">{pad2(round)}</b></span>
        <span key={phase} className="prts-hud-phase max-sm:inline-flex"><PhaseIcon size={12} aria-hidden />{phaseLabel(phase)}</span>
        <span className={cn("prts-num", lpLow ? "text-alert-text" : "text-primary")}><Castle size={14} aria-hidden /> {lp}</span>
      </div>

      <dl className="grid grid-cols-3 gap-px border border-line-2 bg-line-2 [&>div]:bg-surface-ink [&>div]:px-2 [&>div]:py-1.5">
        <div>
          <dt className="prts-micro">ROUND</dt>
          <dd className="mt-1 [&_.prts-seg-display]:h-7"><SegDisplay value={pad2(round)} label="回合" /></dd>
        </div>
        <div>
          <dt className="prts-micro">LP ♜</dt>
          <dd className={cn("mt-1 [&_.prts-seg-display]:h-7", lpLow && "[&_.prts-seg-display]:text-alert!")}><SegDisplay value={pad2(lp)} label="生命值" /></dd>
        </div>
        <div>
          <dt className="prts-micro">FUNDS</dt>
          <dd className="mt-1.5 flex items-center gap-1 text-hazard-text"><Coins className="size-4" aria-hidden /><span className="prts-num text-xl leading-none">{funds}</span></dd>
        </div>
      </dl>

      {boss && (boss.hpRatio != null || boss.damageShare != null) && (
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold">{boss.name ?? "首领"} <span className="prts-micro ml-1" aria-hidden>BOSS POOL</span></span>
            <span className="prts-num text-muted-foreground">伤害占比 <b className="text-foreground">{percent(boss.damageShare)}</b></span>
          </div>
          {boss.hpRatio != null && (
            <div role="meter" aria-label="首领剩余血量" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(boss.hpRatio * 100)}
              className="prts-segbar [--_fill:var(--alert)] [--segs:20]" style={{ "--v": boss.hpRatio } as CSSProperties} />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-2 pt-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Timer className="size-3.5" aria-hidden />决策 <b className="prts-num text-foreground">{duration(decisionMs)}</b></span>
        {tokens && (
          <span className="inline-flex items-center gap-1"><Cpu className="size-3.5" aria-hidden />Token
            <b className="prts-num text-foreground">{compactNumber(inputTokens)}</b>/<b className="prts-num text-foreground">{compactNumber(outputTokens)}</b>
            <span className="sr-only">输入/输出</span>
          </span>
        )}
      </div>
    </section>
  );
}

/** Bond strip: one BondRing per bond, active bonds first. */
export function BondStrip({ bonds, className }: { bonds: BondStatusView[]; className?: string }) {
  const sorted = [...bonds].sort((a, b) => Number(!!a.off) - Number(!!b.off)
    || Number(bondIsActive(b)) - Number(bondIsActive(a)) || b.count - a.count);
  return (
    <section aria-label="盟约" className={cn("prts-panel prts-panel--cut-sm prts-panel--flat p-3", className)}>
      <h3 className="mb-2 text-xs font-extrabold">盟约 <span className="prts-micro ml-1" aria-hidden>COVENANT</span></h3>
      {sorted.length === 0 ? <p className="text-xs text-muted-foreground">尚无盟约成员。</p> : (
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-2">
          {sorted.map((bond) => {
            const segments = Math.min(Math.max(...bond.thresholds, bond.count, 1), 9);
            const active = bondIsActive(bond);
            const next = bond.thresholds.find((threshold) => threshold > bond.count);
            const lit = bond.off || (!active && bond.count >= (bond.thresholds[0] ?? Infinity))
              ? 0 : Math.min(bond.count, segments);
            return (
              <li key={bond.id} className={cn("flex min-w-0 items-center gap-1.5", bond.off && "opacity-45", !active && !bond.off && "opacity-75")}
                aria-label={`${bond.name} ${bond.count} 人${bond.off ? "，本局禁用" : active ? "，已激活" : "，未激活"}`}>
                <span className="[&_.prts-bond]:size-9"><BondRing segments={segments} lit={lit} tiers={bond.thresholds.slice(0, 3)} /></span>
                <span className="min-w-0">
                  <b className={cn("block truncate text-xs", active && "text-primary")}>{bond.name}</b>
                  <span className="prts-num text-[11px] text-muted-foreground">{bond.off ? "禁用" : `${bond.count}${next ? `/${next}` : active ? " MAX" : ""}`}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
