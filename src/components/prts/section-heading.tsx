import type { ReactNode } from "react";

export function SectionHeading({ kicker, title, actions, description, index }: {
  kicker: string; title: string; actions?: ReactNode; description?: string; index?: string;
}) {
  return (
    <div className="relative mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3">
      <div className="space-y-2 border-l-3 border-l-primary pl-3">
        <p className="prts-micro" aria-hidden>{index && <span className="prts-num mr-2 text-primary">{index}</span>}{kicker}</p>
        <h2 className="text-xl font-extrabold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions}
      <span aria-hidden className="prts-ruler absolute right-0 -bottom-[11px] w-24 opacity-60 sm:w-[120px]" />
    </div>
  );
}
