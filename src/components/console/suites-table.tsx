import { cn } from "cn";

import { EmptyState } from "@/components/prts/empty-state";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { listSuites } from "@/lib/evaluations";

const columns = [
  ["SUITE", ""], ["VERSION", "hidden md:table-cell"], ["MODE", "hidden sm:table-cell"],
  ["DIFFICULTY", ""], ["PROTOCOL", "hidden lg:table-cell"], ["SEEDS", "hidden text-right md:table-cell"],
  ["TIMEOUT", "hidden text-right lg:table-cell"], ["RANKED", ""],
] as const;

export function SuitesTable({ suites }: { suites: Awaited<ReturnType<typeof listSuites>> }) {
  if (!suites.length) return <div className="prts-frame"><EmptyState>当前没有开放的评测套件</EmptyState></div>;
  return (
    <div className="prts-panel prts-reveal overflow-x-auto overflow-y-hidden [&>[data-slot=table-container]]:overflow-visible" tabIndex={0} role="region" aria-label="活跃评测套件">
      <Table>
        <TableCaption className="sr-only">活跃评测套件</TableCaption>
        <TableHeader>
          <TableRow>{columns.map(([label, display]) => <TableHead key={label} scope="col" title={label === "TIMEOUT" ? "单步 / 整局超时" : undefined} className={cn("px-3", display)}>{label}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {suites.map((suite) => (
            <TableRow key={suite.id} className="h-10">
              <TableCell className="px-3 py-1"><p className="font-medium">{suite.name}</p><p className="font-mono text-[11px] text-muted-foreground">{suite.id}</p></TableCell>
              <TableCell className="hidden px-3 font-mono text-xs md:table-cell">{suite.gameVersion}</TableCell>
              <TableCell className="hidden px-3 font-mono text-xs uppercase sm:table-cell">{suite.gameMode}</TableCell>
              <TableCell className="px-3"><span className="inline-flex items-center gap-1"><span className="prts-tier" aria-hidden>{suite.difficulty === "ABYSS" ? "Ⅲ" : suite.difficulty === "HARD" ? "Ⅱ" : "Ⅰ"}</span><Badge variant="outline" className="text-risk">{suite.difficulty}</Badge></span></TableCell>
              <TableCell className="hidden px-3 font-mono text-xs uppercase lg:table-cell">{suite.protocolMode}</TableCell>
              <TableCell className="hidden px-3 text-right font-mono text-xs tabular-nums md:table-cell">{suite.seedCount}</TableCell>
              <TableCell className="hidden px-3 text-right font-mono text-xs tabular-nums lg:table-cell">{suite.stepTimeoutMs / 1000}s / {suite.matchTimeoutMs / 1000}s</TableCell>
              <TableCell className={cn("px-3 font-mono text-xs", suite.isRanked ? "text-primary" : "text-muted-foreground")}>{suite.isRanked ? <span className="prts-hex prts-hex--mint">RANKED</span> : "PRACTICE"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
