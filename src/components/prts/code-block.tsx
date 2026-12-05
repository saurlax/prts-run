"use client";

import { useState, type ReactNode } from "react";
import { cn } from "cn";

import { CopyButton } from "@/components/prts/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="prts-code-toolbar flex min-h-8 flex-wrap items-center gap-x-2 border-b border-line-2 px-2 sm:px-3">
      <div aria-hidden className="mr-auto flex items-center gap-1">
        <i className="size-1.5 bg-primary" /><i className="size-1.5 bg-hazard" /><i className="size-1.5 bg-line-3" />
        <span className="prts-micro ml-1 hidden md:inline">TERMINAL // QUICKSTART</span>
      </div>
      {children}
    </div>
  );
}

export function CodeBlock({ snippets, nested = false }: { snippets: readonly [CodeSnippet, ...CodeSnippet[]]; nested?: boolean }) {
  const [selected, setSelected] = useState(snippets[0].language);
  const active = snippets.find(({ language }) => language === selected) ?? snippets[0];
  const frame = cn("min-w-0", nested ? "border border-line-2" : "prts-panel prts-panel--cut-sm");

  if (snippets.length === 1) {
    return (
      <div className={frame}>
        <Toolbar><span className="prts-micro">{active.language}</span><CopyButton value={active.code} /></Toolbar>
        <Code code={active.code} />
      </div>
    );
  }

  return (
    <Tabs value={active.language} onValueChange={setSelected} className={cn(frame, "gap-0")}>
      <Toolbar>
        <TabsList variant="line" aria-label="代码语言">
          {snippets.map(({ language }) => <TabsTrigger key={language} value={language}>{language}</TabsTrigger>)}
        </TabsList>
        <CopyButton key={active.language} value={active.code} />
      </Toolbar>
      {snippets.map(({ language, code }) => <TabsContent key={language} value={language} className="min-w-0"><Code code={code} /></TabsContent>)}
    </Tabs>
  );
}
