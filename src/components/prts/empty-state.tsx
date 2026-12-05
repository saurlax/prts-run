import type { ReactNode } from "react";

export function EmptyState({ icon, label, children, actions }: { icon?: ReactNode; label?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      {icon && <div className="grid size-10 place-items-center border border-dashed text-muted-foreground">{icon}</div>}
      {label && <p className="font-mono text-xs tracking-[0.14em] text-muted-foreground">{label}</p>}
      <p className="max-w-sm text-sm">{children}</p>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}
