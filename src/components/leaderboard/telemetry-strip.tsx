import { Skeleton } from "@/components/ui/skeleton";

export function TelemetryStrip({ items }: { items: readonly (readonly [string, number | string | null])[] }) {
  return (
    <dl className="mt-10 grid grid-cols-2 border lg:grid-cols-4" aria-busy={items.some(([, value]) => value === null) || undefined}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 border-r p-4 even:border-r-0 nth-[-n+2]:border-b lg:even:border-r lg:nth-[-n+2]:border-b-0 lg:last:border-r-0">
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
          <dd className="mt-2 flex items-center gap-2 font-mono text-2xl tabular-nums">
            {value === null ? <><Skeleton className="h-7 w-16" /><span className="sr-only">加载中</span></> : value}
            {label === "PROTOCOL" && value !== null && <><span className="size-2 rounded-full bg-success" aria-hidden /><span className="sr-only">服务在线</span></>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
