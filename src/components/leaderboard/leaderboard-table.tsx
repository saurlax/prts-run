import { cn } from "cn";
import { ShieldCheck } from "lucide-react";

import { RelativeTime } from "@/components/prts/relative-time";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { getPublicRanking } from "@/lib/terminal-data";

const columns = [
  ["#", ""], ["AGENT", ""], ["CATEGORY", "hidden sm:table-cell"], ["TIER", "hidden sm:table-cell"],
  ["SCORE", ""], ["WIN %", ""], ["BOSS DMG %", "hidden md:table-cell"], ["AVG RND", "hidden md:table-cell"],
  ["DECISION", "hidden lg:table-cell"], ["UPDATED", "hidden lg:table-cell"],
] as const;
const skeletonWidths = ["w-6", "w-40 max-w-full", null, null, "w-12", "w-10"];

function Tier({ value }: { value: string }) {
  return value === "sandbox_verified" ? (
    <Badge variant="outline" className="border-success text-success"><ShieldCheck aria-hidden />VERIFIED</Badge>
  ) : <Badge variant="outline">SELF-REPORTED</Badge>;
}

type Entries = Awaited<ReturnType<typeof getPublicRanking>>;

export function LeaderboardTable({ entries, caption, now }: { entries?: Entries; caption: string; now: number }) {
  return (
    <div className="prts-frame overflow-x-auto overflow-y-hidden max-sm:[&_td]:px-2 max-sm:[&_th]:px-2 xl:overflow-visible [&>[data-slot=table-container]]:overflow-visible" data-ranking aria-busy={!entries || undefined} tabIndex={0} role="region" aria-label={caption}>
      {!entries && <span className="sr-only">加载中</span>}
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader className="sticky top-0 z-10 bg-card xl:top-14">
          <TableRow>{columns.map(([label, display], column) => <TableHead key={label} scope="col" className={cn("px-3 font-mono text-[11px] tracking-[0.12em] text-muted-foreground", display, column >= 4 && "text-right")}>{label}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {entries ? entries.map((entry, index) => {
            const { agent } = entry;
            const category = <Badge variant="outline">{agent.category.toUpperCase()}</Badge>;
            const tier = <Tier value={entry.verificationTier} />;
            const numbers = [
              entry.compositeScore.toFixed(2), (entry.winRate * 100).toFixed(1),
              (entry.avgBossDamageShare * 100).toFixed(1), entry.avgRoundsPassed.toFixed(1),
              entry.avgDecisionMs === null ? <span key="unknown" className="text-muted-foreground">—</span> : `${Math.round(entry.avgDecisionMs)} ms`,
              <RelativeTime key="updated" date={entry.updatedAt} now={now} />,
            ];
            return (
              <TableRow key={entry.id} className="h-10">
                <TableCell className={cn("border-l-2 px-3 py-1 font-mono tabular-nums", index === 0 ? "border-l-primary font-semibold text-primary" : index < 3 ? "border-l-foreground/40" : "border-l-transparent")}>{String(index + 1).padStart(2, "0")}</TableCell>
                <TableCell className="px-3 py-1">
                  <div className="max-w-40 truncate font-medium sm:max-w-64">{agent.name}</div>
                  <div className="flex max-w-40 flex-wrap items-center gap-x-1 font-mono text-[11px] text-muted-foreground sm:max-w-64">
                    <span className="truncate">{entry.owner ? `@${entry.owner}/` : ""}{agent.slug}</span>
                    <span className="flex flex-wrap gap-1 sm:hidden">{category}{tier}</span>
                  </div>
                </TableCell>
                <TableCell className="hidden px-3 py-1 sm:table-cell">{category}</TableCell>
                <TableCell className="hidden px-3 py-1 sm:table-cell">{tier}</TableCell>
                {numbers.map((value, column) => <TableCell key={columns[column + 4][0]} className={cn("px-3 py-1 text-right font-mono tabular-nums", columns[column + 4][1], column === 0 && "font-semibold")}>{value}</TableCell>)}
              </TableRow>
            );
          }) : Array.from({ length: 8 }, (_, row) => (
            <TableRow key={row} className="h-10">
              {columns.map(([label, display], column) => <TableCell key={label} className={cn("px-3", display)}>{skeletonWidths[column] && <Skeleton className={cn("h-3", skeletonWidths[column], column >= 4 && "ml-auto")} />}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {entries && <p className="border-t px-3 py-2 text-xs text-muted-foreground">共 {entries.length} 个 Agent · 每 60 秒刷新</p>}
    </div>
  );
}
