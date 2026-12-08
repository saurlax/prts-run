"use client";

import { cn } from "cn";
import { Lock, Snowflake } from "lucide-react";
import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { roman, shortName } from "./format";
import type {
  BoardGeometryView, BoardTileView, BoardUnitView, Direction, PieceView, ShopView, TileTerrain,
} from "./types";

const CELL = 56;
const GAP = 6;
const PITCH = CELL + GAP;
const PAD_LEFT = 24;
const PAD_TOP = 20;
const PAD = 12;
const HALF = CELL / 2;

const dirAngle: Record<Direction, number> = { RIGHT: 0, DOWN: 90, LEFT: 180, UP: -90 };
const dirLabel: Record<Direction, string> = { UP: "朝上", RIGHT: "朝右", DOWN: "朝下", LEFT: "朝左" };
const terrainLabel: Record<TileTerrain, string> = {
  ground: "地面", high: "高台", road: "路径", spawn: "出怪口", goal: "保护点", blocked: "障碍", water: "深水",
};

function layout(geometry: BoardGeometryView) {
  const [r0, r1] = geometry.rows;
  const [c0, c1] = geometry.cols;
  const cols = c1 - c0 + 1;
  const rows = r1 - r0 + 1;
  const x = (col: number) => PAD_LEFT + (col - c0) * PITCH;
  const y = (row: number) => PAD_TOP + (r1 - row) * PITCH;
  return {
    r0, r1, c0, c1, x, y,
    cx: (col: number) => x(col) + HALF,
    cy: (row: number) => y(row) + HALF,
    width: PAD_LEFT + cols * PITCH - GAP + PAD,
    height: PAD_TOP + rows * PITCH - GAP + PAD,
  };
}

/** Accessible name of a piece, shared by the board, racks and inspector. */
export function pieceLabel(piece: PieceView) {
  const parts = [piece.name];
  if (piece.tier) parts.push(`${piece.tier} 阶`);
  if (piece.elite) parts.push("精锐");
  if (piece.kind === "token") parts.push(`召唤物${piece.count && piece.count > 1 ? ` ×${piece.count}` : ""}`);
  if (piece.standIn) parts.push("补位");
  if (piece.items?.length) parts.push(`装备 ${piece.items.map((item) => item.name).join("、")}`);
  return parts.join("，");
}

function Cube({ enemy }: { enemy?: boolean }) {
  return (
    <g className={enemy ? "prts-cube-enemy" : "prts-cube-home"} transform="translate(0 2) scale(.58)">
      <ellipse rx="31" ry="19" fill="currentColor" opacity=".1" />
      <g transform="translate(0 -13) scale(1 1.2)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M0-25 22-12V14L0 27-22 14V-12Z" fill="currentColor" fillOpacity=".14" />
        <path d="M-22-12 0 1 22-12M0 1V27M-22 14 0 1 22 14" fill="none" />
        {enemy ? <path d="M0-19 8-9H-8ZM0-16v3m0 1v1" fill="var(--surface-ink)" /> : <path d="m0-18 8 5-8 5-8-5Z" fill="currentColor" />}
      </g>
    </g>
  );
}

function Tile({ tile, hazardId }: { tile: BoardTileView; hazardId: string }) {
  const { terrain, deploy } = tile;
  const fill = terrain === "high" ? "prts-spec-tile-high" : terrain === "blocked" ? "prts-spec-tile-blocked"
    : terrain === "water" ? "prts-spec-tile-water" : terrain === "ground" ? "prts-spec-tile-ground" : "prts-spec-tile-road";
  return (
    <>
      <path d={`M0 ${CELL - 2}H${CELL}V${CELL + 4}H4L0 ${CELL}Z`} className="prts-tile-thickness" />
      <rect width={CELL} height={CELL} className={cn("prts-spec-tile", fill)} />
      {terrain === "high" && <rect x="2" y="2" width={CELL - 4} height={CELL - 4} fill="none" stroke={`url(#${hazardId})`} strokeWidth="4" opacity=".85" />}
      {terrain === "blocked" && <path d={`M10 10H${CELL - 10}V${CELL - 10}H10Z M10 10L${CELL - 10} ${CELL - 10}M${CELL - 10} 10L10 ${CELL - 10}`} stroke="var(--line-3)" fill="none" />}
      {terrain === "water" && <path d={`M8 22q6-4 12 0t12 0 12 0M8 34q6-4 12 0t12 0 12 0`} stroke="var(--signal)" strokeOpacity=".45" fill="none" />}
      <path d={`M5 13V5H13M${CELL - 13} ${CELL - 5}H${CELL - 5}V${CELL - 13}`} fill="none"
        stroke={deploy ? "var(--primary)" : "var(--line-3)"} opacity={deploy ? .75 : .45} />
      {deploy === "melee" && <rect x={CELL - 11} y="5" width="6" height="6" fill="var(--primary)" opacity=".55" />}
      {deploy === "ranged" && <path d={`M${CELL - 8} 4l4 4-4 4-4-4Z`} fill="var(--primary)" opacity=".55" />}
      {tile.label && <text x="6" y={CELL - 6} className="prts-num" fontSize="9" fill="var(--text-lo)">{tile.label}</text>}
      {terrain === "spawn" && <g transform={`translate(${HALF} ${HALF})`}><Cube enemy /></g>}
      {terrain === "goal" && <g transform={`translate(${HALF} ${HALF})`}><Cube /></g>}
    </>
  );
}

function UnitChip({ unit, selected, onSelect }: { unit: BoardUnitView; selected: boolean; onSelect?: (uid: string) => void }) {
  const token = unit.kind === "token";
  const items = unit.items ?? [];
  const accent = token ? "var(--signal)" : unit.elite ? "var(--hazard)" : "var(--primary)";
  const label = `${pieceLabel(unit)}，${dirLabel[unit.dir]}`;
  function key(event: KeyboardEvent) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onSelect?.(unit.uid);
  }
  return (
    <g role={onSelect ? "button" : "img"} tabIndex={onSelect ? 0 : undefined} aria-label={label} aria-pressed={onSelect ? selected : undefined}
      data-selected={selected || undefined} className="prts-spec-unit" onClick={onSelect && (() => onSelect(unit.uid))} onKeyDown={onSelect && key}>
      <title>{label}</title>
      <rect x={-HALF} y={-HALF} width={CELL} height={CELL} fill="transparent" />
      <path className="prts-spec-unit-focus" fill="none" strokeWidth="2"
        d={`M${-HALF - 3} ${-HALF + 7}V${-HALF - 3}H${-HALF + 7}M${HALF - 7} ${-HALF - 3}H${HALF + 3}V${-HALF + 7}M${HALF + 3} ${HALF - 7}V${HALF + 3}H${HALF - 7}M${-HALF + 7} ${HALF + 3}H${-HALF - 3}V${HALF - 7}`} />
      <g transform={`rotate(${dirAngle[unit.dir]})`}>
        <path d="M22-6 29 0 22 6Z" fill={accent} />
      </g>
      {token
        ? <circle r="16" fill="var(--surface-ink)" stroke={accent} strokeWidth="1.5" strokeDasharray="4 3" />
        : <path d="M-19-19H13L19-13V19H-13L-19 13Z" fill="var(--surface-ink)" stroke={accent} strokeWidth={unit.elite ? 2 : 1.5} />}
      {unit.elite && !token && <path d="M5-19H13L19-13V-5Z" fill="var(--hazard)" />}
      <text y={items.length ? 2 : 4.5} textAnchor="middle" fontSize={token ? 11 : 13} fontWeight="800" fill="var(--foreground)" className="font-heading">
        {shortName(unit.name, unit.shortName)}
      </text>
      {unit.tier ? (
        <g transform={`translate(${-HALF + 1} ${-HALF + 1})`}>
          <rect width="15" height="13" fill="var(--foreground)" />
          <text x="7.5" y="10" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--background)" className="prts-num">{roman(unit.tier)}</text>
        </g>
      ) : null}
      {items.slice(0, 3).map((item, i) => (
        <path key={item.uid ?? item.id + i} d={`M${-8 + i * 8} 9.5l3 3-3 3-3-3Z`} fill="var(--hazard)" />
      ))}
      {items.length > 3 && <text x="11" y="16" fontSize="7" fill="var(--hazard-text)" className="prts-num">+{items.length - 3}</text>}
      {token && (unit.count ?? 1) > 1 && <text x="13" y="-12" fontSize="9" fill="var(--signal)" className="prts-num">×{unit.count}</text>}
      {unit.standIn && <text x="-15" y="17" fontSize="7" fill="var(--text-lo)">替</text>}
    </g>
  );
}

export type TacticalBoardProps = {
  geometry: BoardGeometryView;
  units: BoardUnitView[];
  /** Tiles touched by the current step, outlined in signal. */
  highlights?: Array<[number, number]>;
  selectedUid?: string | null;
  onSelect?: (uid: string) => void;
  /** Accessible name of the board figure. */
  label?: string;
  className?: string;
};

/** Flat 2D SVG board: terrain, routes, spawn/goal cubes, deployed units. Size follows the geometry window. */
export function TacticalBoard({ geometry, units, highlights = [], selectedUid, onSelect, label = "战术棋盘", className }: TacticalBoardProps) {
  const hazardId = "prts-hz-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const box = useMemo(() => layout(geometry), [geometry]);
  const tiles = useMemo(() => {
    const byKey = new Map(geometry.tiles.map((tile) => [`${tile.row},${tile.col}`, tile]));
    const out: BoardTileView[] = [];
    for (let row = box.r1; row >= box.r0; row--) {
      for (let col = box.c0; col <= box.c1; col++) out.push(byKey.get(`${row},${col}`) ?? { row, col, terrain: "ground" });
    }
    return out;
  }, [geometry.tiles, box]);
  const inWindow = (row: number, col: number) => row >= box.r0 && row <= box.r1 && col >= box.c0 && col <= box.c1;
  const routes = (geometry.routes ?? []).map((points) => points.filter(([r, c]) => inWindow(r, c))
    .map(([r, c], i) => `${i ? "L" : "M"}${box.cx(c)} ${box.cy(r)}`).join(" ")).filter(Boolean);
  const visibleUnits = units.filter((unit) => inWindow(unit.row, unit.col));

  return (
    <svg viewBox={`0 0 ${box.width} ${box.height}`} role="group" aria-label={`${label}，${visibleUnits.length} 个单位`}
      className={cn("prts-spec-board block h-auto w-full", className)}>
      <defs>
        <pattern id={hazardId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#1D1F20" /><rect width="4" height="8" fill="var(--hazard)" />
        </pattern>
      </defs>
      <g aria-hidden className="prts-num" fontSize="9" fill="var(--text-lo)">
        {Array.from({ length: box.c1 - box.c0 + 1 }, (_, i) => (
          <text key={i} x={box.cx(box.c0 + i)} y={PAD_TOP - 7} textAnchor="middle">{box.c0 + i}</text>
        ))}
        {Array.from({ length: box.r1 - box.r0 + 1 }, (_, i) => (
          <text key={i} x={PAD_LEFT - 8} y={box.cy(box.r1 - i) + 3} textAnchor="end">{box.r1 - i}</text>
        ))}
      </g>
      <g aria-hidden>
        {tiles.map((tile) => (
          <g key={`${tile.row},${tile.col}`} transform={`translate(${box.x(tile.col)} ${box.y(tile.row)})`}>
            <title>{`${tile.row},${tile.col} · ${terrainLabel[tile.terrain]}${tile.deploy ? ` · 可部署${tile.deploy === "melee" ? "近战位" : "远程位"}` : ""}`}</title>
            <Tile tile={tile} hazardId={hazardId} />
          </g>
        ))}
        {routes.map((d, i) => (
          <g key={i}>
            <path d={d} className="prts-board-route-halo" />
            <path d={d} className="prts-spec-route prts-loop" />
          </g>
        ))}
        {highlights.filter(([r, c]) => inWindow(r, c)).map(([r, c]) => (
          <g key={`${r},${c}`} transform={`translate(${box.x(c)} ${box.y(r)})`} className="prts-spec-highlight">
            <rect x="1" y="1" width={CELL - 2} height={CELL - 2} fill="none" stroke="var(--signal)" strokeWidth="2" />
            <rect x="1" y="1" width={CELL - 2} height={CELL - 2} fill="var(--signal)" opacity=".1" />
          </g>
        ))}
      </g>
      <g>
        {visibleUnits.map((unit) => (
          <g key={unit.uid} className="prts-spec-unit-pos" style={{ transform: `translate(${box.cx(unit.col)}px, ${box.cy(unit.row)}px)` } as CSSProperties}>
            <UnitChip unit={unit} selected={unit.uid === selectedUid} onSelect={onSelect} />
          </g>
        ))}
      </g>
    </svg>
  );
}

function RackSlot({ piece, selected, onSelect }: { piece: PieceView | null; selected: boolean; onSelect?: (uid: string) => void }) {
  if (!piece) return <li aria-label="空位" className="h-12 border border-dashed border-line-2 bg-surface-ink/40" />;
  const accent = piece.kind === "token" ? "border-signal" : piece.kind === "item" ? "border-hazard/70" : piece.elite ? "border-hazard" : "border-line-3";
  return (
    <li className="min-w-0">
      <button type="button" aria-pressed={selected} aria-label={pieceLabel(piece)} title={pieceLabel(piece)} onClick={() => onSelect?.(piece.uid)}
        className={cn("prts-brackets relative flex h-12 w-full min-w-0 flex-col items-center justify-center border bg-surface-ink px-1 [--bk-l:6px] hover:bg-surface-3", accent, selected && "prts-brackets-on bg-surface-2")}>
        {piece.tier ? <span aria-hidden className="prts-tier absolute top-0 left-0 h-3.5 min-w-3.5 text-[9px]">{roman(piece.tier)}</span> : null}
        {piece.elite && <span aria-hidden className="absolute top-0 right-0 size-0 border-t-[8px] border-l-[8px] border-t-hazard border-l-transparent" />}
        <span className="max-w-full truncate font-heading text-xs font-extrabold">{shortName(piece.name, piece.shortName)}</span>
        {piece.kind === "item" ? <span className="prts-micro text-[8px] tracking-[.12em]">ITEM</span>
          : piece.items?.length ? <span aria-hidden className="flex gap-0.5">{piece.items.slice(0, 3).map((item, i) => <i key={item.uid ?? i} className="size-1.5 rotate-45 bg-hazard" />)}</span> : null}
      </button>
    </li>
  );
}

/** Hand (备战席) or temp rack. Slots keep their engine index; `null` renders as an empty slot. */
export function PieceRack({ title, en, pieces, selectedUid, onSelect, className }: {
  title: string; en: string; pieces: Array<PieceView | null>; selectedUid?: string | null; onSelect?: (uid: string) => void; className?: string;
}) {
  const filled = pieces.filter(Boolean).length;
  return (
    <section aria-label={`${title} ${filled}/${pieces.length}`} className={cn("min-w-0", className)}>
      <header className="mb-1.5 flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-extrabold">{title} <span className="prts-micro ml-1" aria-hidden>{en}</span></h3>
        <span className="prts-num text-[11px] text-muted-foreground">{filled}/{pieces.length}</span>
      </header>
      <ul className="grid grid-cols-[repeat(min(var(--cols),5),minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
        style={{ "--cols": Math.max(1, Math.min(pieces.length, 10)) } as CSSProperties}>
        {pieces.map((piece, i) => <RackSlot key={piece?.uid ?? `empty-${i}`} piece={piece} selected={!!piece && piece.uid === selectedUid} onSelect={onSelect} />)}
      </ul>
    </section>
  );
}

/** Current shop row: tier, price hex, sold / frozen marks, shop level. */
export function ShopRack({ shop, className }: { shop: ShopView; className?: string }) {
  return (
    <section aria-label={`调度中心 等级 ${shop.level}`} className={cn("min-w-0", className)}>
      <header className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-xs font-extrabold">调度中心 <span className="prts-micro ml-1" aria-hidden>SHOP</span></h3>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="prts-num">LV <b className="text-foreground">{shop.level}</b>{shop.maxLevel ? `/${shop.maxLevel}` : ""}</span>
          {shop.upgradePrice ? <span>升级 <b className="prts-num text-hazard-text">{shop.upgradePrice}</b></span> : null}
          {shop.refreshPrice != null && <span>刷新 <b className="prts-num text-hazard-text">{shop.refreshPrice}</b></span>}
          {shop.frozen && <span className="inline-flex items-center gap-1 border border-signal px-1.5 text-signal"><Snowflake className="size-3" aria-hidden />已冻结</span>}
        </div>
      </header>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {shop.slots.map((slot, i) => slot ? (
          <li key={i} aria-label={`${slot.index + 1} 号位 ${slot.name}，${slot.price} 资金${slot.sold ? "，已售出" : ""}${slot.frozen ? "，已冻结" : ""}`}
            className={cn("relative flex min-h-14 min-w-0 flex-col justify-between gap-1 border bg-surface-ink p-1.5", slot.elite ? "border-hazard" : "border-line-2", slot.sold && "opacity-45", slot.frozen && "border-signal")}>
            <div className="flex items-center justify-between gap-1">
              {slot.tier ? <span aria-hidden className="prts-tier h-3.5 min-w-3.5 text-[9px]">{roman(slot.tier)}</span> : <span className="prts-micro text-[8px]">ITEM</span>}
              {slot.frozen ? <Snowflake className="size-3 text-signal" aria-hidden /> : slot.sold ? <Lock className="size-3 text-muted-foreground" aria-hidden /> : null}
            </div>
            <span className={cn("truncate text-xs font-semibold", slot.sold && "line-through")}>{slot.name}</span>
            <span aria-hidden className="prts-hex self-start">{slot.price}</span>
          </li>
        ) : <li key={i} aria-label="空位" className="min-h-14 border border-dashed border-line-2" />)}
      </ul>
    </section>
  );
}

/** Detail strip for the selected piece. */
export function PieceInspector({ piece, position, missing, aside }: {
  piece?: PieceView | null; position?: { row: number; col: number; dir: Direction } | null; missing?: boolean; aside?: ReactNode;
}) {
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 border-y border-line-2 bg-surface-ink/60 px-3 py-2 text-xs">
      <div aria-live="polite" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
      {piece ? (
        <>
          <span className="flex items-center gap-2">
            {piece.tier ? <span className="prts-tier" aria-hidden>{roman(piece.tier)}</span> : null}
            <b className="font-heading text-sm font-extrabold">{piece.name}</b>
            {piece.elite && <span className="prts-hex">精锐</span>}
            {piece.kind === "token" && <span className="prts-hex prts-hex--signal">召唤物{piece.count && piece.count > 1 ? ` ×${piece.count}` : ""}</span>}
            {piece.standIn && <span className="border border-line-2 px-1 text-muted-foreground">补位</span>}
          </span>
          {position && <span className="prts-num text-muted-foreground">({position.row},{position.col}) · {dirLabel[position.dir]}</span>}
          {piece.items?.length ? <span className="text-muted-foreground">装备 <span className="text-hazard-text">{piece.items.map((item) => item.name).join(" / ")}</span></span> : null}
          {piece.details?.map((line) => <span key={line} className="text-muted-foreground">{line}</span>)}
        </>
      ) : (
        <span className="text-muted-foreground">{missing ? "所选单位已不在此帧中。" : "点击棋盘或备战席上的单位查看详情。"}<span className="prts-micro ml-2" aria-hidden>INSPECT</span></span>
      )}
      </div>
      {aside}
    </div>
  );
}

export type TacticalBoardPanelProps = Omit<TacticalBoardProps, "selectedUid" | "onSelect"> & {
  hand?: Array<PieceView | null>;
  temp?: Array<PieceView | null>;
  shop?: ShopView | null;
  deployCount?: number | null;
  deployCap?: number | null;
};

/** Board + inspector + bench/temp racks + shop, with selection shared across all of them. */
export function TacticalBoardPanel({ hand = [], temp = [], shop, deployCount, deployCap, ...board }: TacticalBoardPanelProps) {
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const toggle = (uid: string) => setSelectedUid((current) => (current === uid ? null : uid));
  const onBoard = selectedUid ? board.units.find((unit) => unit.uid === selectedUid) : undefined;
  const selected = onBoard ?? (selectedUid ? [...hand, ...temp].find((piece) => piece?.uid === selectedUid) : null);

  return (
    <div className="min-w-0 space-y-3">
      <div className="overflow-x-auto pb-1">
        <TacticalBoard {...board} selectedUid={selectedUid} onSelect={toggle} className="min-w-[520px]" />
      </div>
      <p className="prts-micro -mt-2 text-center sm:hidden" aria-hidden>← SWIPE // 左右滑动查看完整棋盘 →</p>
      <PieceInspector piece={selected} position={onBoard ? { row: onBoard.row, col: onBoard.col, dir: onBoard.dir } : null} missing={!!selectedUid && !selected}
        aside={deployCap != null && (
          <span className="prts-micro tabular-nums" aria-label={`已部署 ${deployCount ?? 0}/${deployCap}`}>
            DEPLOY <b className="prts-num text-foreground">{deployCount ?? 0}/{deployCap}</b>
          </span>
        )} />
      {(hand.length > 0 || temp.length > 0) && (
        <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {hand.length > 0 && <PieceRack title="备战席" en="BENCH" pieces={hand} selectedUid={selectedUid} onSelect={toggle} />}
          {temp.length > 0 && <PieceRack title="暂存区" en="TEMP" pieces={temp} selectedUid={selectedUid} onSelect={toggle} />}
        </div>
      )}
      {shop && <ShopRack shop={shop} />}
    </div>
  );
}
