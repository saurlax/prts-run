import { Radar } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ icon, label = "AWAITING AGENT", labelCn, children, actions }: {
  icon?: ReactNode; label?: string; labelCn?: string; children: ReactNode; actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 border-b border-dashed px-4 py-10 text-center">
      <div className="prts-radar prts-loop grid size-24 place-items-center border border-line-2 text-primary" aria-hidden>{icon ?? <Radar size={24} />}</div>
      <div>
        {labelCn && <p className="font-heading text-base font-extrabold">{labelCn}</p>}
        <p className="prts-micro" aria-hidden>{label}</p>
      </div>
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}
