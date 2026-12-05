import { Castle, Coffee, Swords } from "lucide-react";

export function HudPill({ combat }: { combat: boolean }) {
  const Icon = combat ? Swords : Coffee;
  return (
    <div className="prts-hud-pill">
      <span>回合 <b className="prts-tier">04</b></span>
      <span key={String(combat)} className="prts-hud-phase"><Icon size={12} />{combat ? "作战阶段" : "休整期"}</span>
      <span className="prts-num text-primary"><Castle size={14} /> 23</span>
    </div>
  );
}
