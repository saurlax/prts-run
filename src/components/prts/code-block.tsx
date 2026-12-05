"use client";

import { useId } from "react";
import { cn } from "cn";

import { CopyButton } from "@/components/prts/copy-button";

export type CodeSnippet = { language: string; code: string };

function Code({ code }: { code: string }) {
  return (
    <pre tabIndex={0} aria-label="代码示例" className="prts-code-content max-h-96 overflow-auto p-4 font-mono text-[13px] leading-6 focus-visible:outline-offset-[-2px]">
      <code>{code.split("\n").map((line, index) => (
        <span key={index} className={/^(#|\/\/)/.test(line.trimStart()) ? "text-muted-foreground" : undefined}>{index > 0 && "\n"}{line}</span>
      ))}<span aria-hidden className="prts-code-cursor prts-loop text-primary"> ▍</span></code>
    </pre>
  );
}

function ToolbarMark() {
  return (
    <div aria-hidden className="mr-auto flex min-w-0 items-center gap-1">
      <i className="size-1.5 bg-primary" /><i className="size-1.5 bg-hazard" /><i className="size-1.5 bg-line-3" />
      <span className="prts-micro ml-1 hidden truncate md:inline">TERMINAL // QUICKSTART</span>
    </div>
  );
}

export function CodeBlock({ snippets, nested = false }: { snippets: readonly [CodeSnippet, ...CodeSnippet[]]; nested?: boolean }) {
  const languageGroup = useId();
  const [first] = snippets;
  const frame = cn("min-w-0", nested ? "border border-line-2" : "prts-panel prts-panel--cut-sm");

  if (snippets.length === 1) {
    return (
      <div className={frame}>
        <div className="prts-code-toolbar flex min-h-8 items-center gap-2 border-b border-line-2 px-2 sm:px-3">
          <ToolbarMark />
          <span className="prts-micro">{first.language}</span>
          <CopyButton value={first.code} />
        </div>
        <Code code={first.code} />
      </div>
    );
  }

  return (
    <fieldset aria-label="代码语言" className={frame}>
      {/* Native radios keep the visible shell interactive before React hydrates. */}
      <div className="grid items-stretch" style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(${snippets.length}, max-content) 8.5rem` }}>
        <div aria-hidden className="prts-code-toolbar col-span-full col-start-1 row-start-1 flex border-b border-line-2 px-2 sm:px-3">
          <ToolbarMark />
        </div>
        {snippets.map(({ language, code }, index) => (
          <div key={language} className="contents">
            <input id={`${languageGroup}-${index}`} className="peer sr-only" type="radio" name={languageGroup} value={language} defaultChecked={index === 0} />
            <label htmlFor={`${languageGroup}-${index}`} className="relative row-start-1 flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-b-2 border-transparent px-2 font-display text-xs font-semibold text-muted-foreground hover:text-foreground peer-checked:border-primary peer-checked:bg-surface-2 peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-ring sm:min-h-8"
              style={{ gridColumnStart: index + 2 }}>
              {language}
            </label>
            <div className="z-0 col-start-[-2] row-start-1 hidden items-center justify-end pr-1 peer-checked:flex">
              <CopyButton value={code} />
            </div>
            <div className="col-span-full col-start-1 row-start-2 hidden min-w-0 peer-checked:block">
              <Code code={code} />
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
