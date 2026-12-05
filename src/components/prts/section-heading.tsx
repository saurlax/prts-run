import type { ReactNode } from "react";

export function SectionHeading({ kicker, title, actions, description }: { kicker: string; title: string; actions?: ReactNode; description?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-2">
        <p className="prts-kicker">{kicker}</p>
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
