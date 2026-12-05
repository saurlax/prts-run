import type { CSSProperties } from "react";

export function PhaseBanner({ cn, en }: { cn: string; en: string }) {
  return (
    <h2 className="prts-phase">
      <span className="prts-phase-arrows" aria-hidden>{[0, 1, 2, 3].map((i) => <i className="prts-loop" key={i} style={{ "--i": i } as CSSProperties} />)}</span>
      <span className="prts-phase-title"><span className="prts-micro" aria-hidden>{en}</span>{cn}</span>
      <span className="prts-phase-arrows prts-phase-arrows-reverse" aria-hidden>{[0, 1, 2, 3].map((i) => <i className="prts-loop" key={i} style={{ "--i": i } as CSSProperties} />)}</span>
      <span className="prts-phase-shutter" aria-hidden />
    </h2>
  );
}
