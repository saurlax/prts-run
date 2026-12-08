import type { BondStatusView, MatchOutcome, PhaseCode, RunMatchStatus, RunStatus } from "./types";

export function bondIsActive(bond: BondStatusView) {
  return !bond.off && (bond.active ?? (bond.count >= (bond.thresholds[0] ?? Infinity)));
}

const phaseNames: Record<string, string> = {
  LOBBY: "等待中", INFO_CHECK: "确认本局信息", BAND_DRAFT: "选择策略", CUSTOM_CHECK: "选择自编", BATTLE_CHECK: "协议启动",
  ROUND_START: "回合开始", SP_DRAFT: "机变阶段", PREP: "休整期", COMBAT: "作战中", UNITE: "联防阶段",
  SETTLE: "结算", FINAL_ASSAULT: "最终攻势", HIDDEN_CORE: "隐秘核心", RESULT: "模拟结束",
};

const combatPhases = new Set(["COMBAT", "UNITE", "FINAL_ASSAULT", "HIDDEN_CORE"]);

export const phaseLabel = (phase: PhaseCode) => phaseNames[phase] ?? phase;
export const isCombatPhase = (phase: PhaseCode) => combatPhases.has(phase);

const romans = ["", "Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];
export const roman = (tier?: number | null) => (tier && romans[tier]) || "";

export const difficultyTier: Record<string, string> = { FUNNY: "0", NORMAL: "Ⅰ", HARD: "Ⅱ", ABYSS: "Ⅲ" };

/** Parse an HTTP(S) URL without embedded credentials. */
export function safeHttpUrl(raw?: string | null): { href: string; label: string } | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    const path = url.pathname.replace(/\/+$/, "");
    return { href: url.toString(), label: `${url.host}${path}` };
  } catch {
    return null;
  }
}

export const runStatusMeta: Record<string, { cn: string; en: string; className: string; tone: "mint" | "alert" | "risk" | "dim" }> = {
  queued: { cn: "排队中", en: "QUEUED", className: "border-line-2 text-muted-foreground", tone: "dim" },
  running: { cn: "评测中", en: "LIVE", className: "border-primary text-primary", tone: "mint" },
  completed: { cn: "已完成", en: "COMPLETED", className: "border-line-3 text-foreground", tone: "dim" },
  failed: { cn: "失败", en: "FAILED", className: "border-alert text-alert-text", tone: "alert" },
  aborted: { cn: "已中止", en: "ABORTED", className: "border-risk text-risk", tone: "risk" },
  expired: { cn: "已超时", en: "EXPIRED", className: "border-risk text-risk", tone: "risk" },
  cancelled: { cn: "已取消", en: "CANCELLED", className: "border-line-2 text-muted-foreground", tone: "dim" },
};

export function getRunStatusMeta(status: RunStatus) {
  return runStatusMeta[status] ?? { cn: status, en: status.toUpperCase(), className: "border-line-2 text-muted-foreground", tone: "dim" as const };
}

export const pad2 = (value: number) => String(Math.max(0, Math.trunc(value))).padStart(2, "0");

export function percent(value: number | null | undefined, digits = 1) {
  return value == null ? "—" : `${(value * 100).toFixed(digits)}%`;
}

export function compactNumber(value: number | null | undefined) {
  if (value == null) return "—";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

export function duration(ms: number | null | undefined) {
  if (ms == null) return "—";
  return ms >= 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}

export const shortName = (name: string, short?: string | null) => short || [...name].slice(0, 2).join("");

type StatusMeta = { cn: string; en: string; tone: "mint" | "alert" | "risk" | "dim" | "signal" };

export const runMatchStatusMeta: Record<RunMatchStatus, StatusMeta> = {
  QUEUED: { cn: "待命", en: "QUEUED", tone: "dim" },
  LIVE: { cn: "进行中", en: "LIVE", tone: "mint" },
  WIN: { cn: "胜利", en: "WIN", tone: "mint" },
  LOSS: { cn: "失败", en: "LOSS", tone: "alert" },
  TIMEOUT: { cn: "超时", en: "TIMEOUT", tone: "risk" },
  ABORTED: { cn: "中止", en: "ABORTED", tone: "risk" },
  ERROR: { cn: "异常", en: "ERROR", tone: "alert" },
};

export const outcomeMeta = (outcome: MatchOutcome) => runMatchStatusMeta[outcome];

type Tone = StatusMeta["tone"];

/** Text color per tone (Archive-safe: alert/risk use their text tokens). */
export const toneText: Record<Tone, string> = {
  mint: "text-primary", alert: "text-alert-text", risk: "text-risk", dim: "text-muted-foreground", signal: "text-signal",
};

/** Filled legend marker per tone; `dim` is an outline (queued = not started). */
export const toneDot: Record<Tone, string> = {
  mint: "bg-primary", alert: "bg-alert", risk: "bg-risk", dim: "border border-line-3", signal: "bg-signal",
};

/** Text + border color per tone. */
export const toneClass: Record<Tone, string> = {
  mint: "text-primary border-primary",
  alert: "text-alert-text border-alert",
  risk: "text-risk border-risk",
  dim: "text-muted-foreground border-line-2",
  signal: "text-signal border-signal",
};
