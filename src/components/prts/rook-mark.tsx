import type { CSSProperties } from "react";

const large = ["101101101", "111111111", "011111110", "001111100", "001111100", "001121100", "001111100", "001111100", "011111110", "111111111", "111111111"];
const small = ["10101", "11111", "01210", "01110", "11111", "11111"];

export function RookMark({ size, className }: { size: "sm" | "lg"; className?: string }) {
  const framed = size === "lg";
  const rows = framed ? large : small;
  return (
    <svg aria-hidden="true" className={className} width={framed ? 84 : 21} height={framed ? 65 : 24}
      viewBox={framed ? "-6 -3 48 46" : "-2 -2 20 24"}>
      {framed && <path d="M0 0H-5V40H0 M32 0H37V40H32" fill="none" stroke="var(--primary)" strokeWidth=".9" />}
      {rows.map((row, y) => (
        <g key={y} className={framed ? "prts-rook-row" : undefined} style={{ "--i": y } as CSSProperties}>
          {[...row].map((dot, x) => dot !== "0" && <circle key={x} cx={x * 4} cy={y * 4} r={1.6 - .5 * y / rows.length}
            fill={dot === "2" ? "var(--primary)" : "currentColor"} opacity={dot === "2" ? 1 : 1 - .48 * y / rows.length} />)}
        </g>
      ))}
    </svg>
  );
}
