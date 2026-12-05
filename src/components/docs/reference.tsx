import { ChevronDown, Link2 } from "lucide-react";
import type { ReactNode } from "react";

import { SectionHeading } from "@/components/prts/section-heading";
import { endpoints, errors } from "./api-data";

export function ReferenceSection({ id, kicker, title, children }: {
  id: string; kicker: string; title: string; children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20" aria-labelledby={`${id}-title`}>
      <div id={`${id}-title`}><SectionHeading kicker={kicker} title={title} /></div>
      <div className="space-y-4 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

export function JsonExample({ label, value }: { label: string; value: object }) {
  return (
    <figure className="min-w-0 border border-line-2 bg-surface-ink">
      <figcaption className="prts-micro border-b border-line-2 bg-surface-2 px-3 py-2">{label}</figcaption>
      <pre tabIndex={0} aria-label={label} className="max-h-80 overflow-auto p-3 font-mono text-xs leading-relaxed focus-visible:-outline-offset-2">
        <code>{JSON.stringify(value, null, 2)}</code>
      </pre>
    </figure>
  );
}

export function ReferenceTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className="prts-panel prts-panel--flat min-w-0 p-px">
      <table className="w-full table-fixed text-left text-xs leading-relaxed [&_code]:wrap-anywhere">
        <thead className="bg-surface-2 text-foreground">
          <tr>{headers.map((header, index) => <th scope="col" key={header} className={index === 0 ? "w-20 p-2 sm:w-34 sm:px-3" : "p-2 sm:px-3"}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(([first, ...cells], index) => (
            <tr key={index} className="border-t border-line-2 align-top">
              <th scope="row" className="wrap-anywhere p-2 font-mono font-semibold text-primary sm:px-3">{first}</th>
              {cells.map((cell, cellIndex) => <td key={cellIndex} className="wrap-anywhere p-2 sm:px-3">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ApiReference() {
  return (
    <div className="space-y-2">
      <p className="mb-4 text-muted-foreground">路径以 <code>/api/v1</code> 开头。JSON 请求使用 <code>Content-Type: application/json</code>。展开条目查看参数、返回示例和权限。</p>
      {endpoints.map(({ slug, method, path, title, access, status, notes, query, request, response, excerpt, alternatives }) => (
        <details key={slug} className="prts-panel prts-panel--flat group open:border-primary/55">
          <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[3rem_minmax(0,1fr)_1rem] items-center gap-2 p-3 hover:bg-surface-2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
            <span className={`border px-1 py-0.5 text-center font-display text-[11px] font-bold ${method === "POST" ? "border-hazard/60 bg-hazard/10 text-hazard-text" : "border-signal/60 bg-signal/10 text-signal"}`}>{method}</span>
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <code className="wrap-anywhere font-semibold">/api/v1{path}</code>
              <span className="text-xs text-muted-foreground">{title}</span>
            </span>
            <ChevronDown aria-hidden className="size-4 text-muted-foreground group-open:rotate-180" />
          </summary>
          <div id={slug} className="scroll-mt-36 space-y-3 border-t border-line-2 p-3 sm:p-4">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-mono text-primary">HTTP {status}</span>
              <span className="font-mono">{access}</span>
              <a href={`#${slug}`} aria-label={`${title}的永久链接`} className="ml-auto p-1 text-muted-foreground hover:text-primary"><Link2 className="size-4" aria-hidden /></a>
            </p>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">{notes.map(note => <li key={note}>{note}</li>)}</ul>
            {query && <p className="wrap-anywhere"><span className="mr-2 font-semibold">查询示例</span><code className="text-primary">{query}</code></p>}
            {!request && <p className="text-xs text-muted-foreground">请求体 · 无</p>}
            <div className="grid gap-2">
              {request && <JsonExample label="REQUEST · JSON" value={request} />}
              <JsonExample label={`RESPONSE · ${status} JSON${excerpt ? " · 节选" : ""}`} value={response} />
              {alternatives?.map(({ label, value }) => <JsonExample key={label} label={label} value={value} />)}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}

export function ErrorReference() {
  return (
    <>
      <JsonExample label="ERROR · JSON" value={{ error: { code: "stale_decision", message: "The decision ID is out of date." } }} />
      <p className="text-muted-foreground">错误返回 <code>error.code</code>、<code>error.message</code>，有附加信息时带 <code>error.details</code>。</p>
      <ReferenceTable headers={["HTTP", "错误码", "处理方式"]} rows={errors.map(([status, codes, note]) => [<span key="status" className="text-alert-text">{status}</span>, <code key="codes">{codes}</code>, note])} />
    </>
  );
}
