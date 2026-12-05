"use client";

import { useState } from "react";
import { cn } from "cn";

import { CopyButton } from "@/components/prts/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type CodeSnippet = { language: string; code: string };

function Code({ code }: { code: string }) {
  return (
    <pre tabIndex={0} aria-label="代码示例" className="max-h-96 overflow-auto bg-background/60 p-4 font-mono text-[13px] leading-6 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring">
      <code>{code.split("\n").map((line, index) => (
        <span key={index} className={/^(#|\/\/)/.test(line.trimStart()) ? "text-muted-foreground" : undefined}>{index > 0 && "\n"}{line}</span>
      ))}</code>
    </pre>
  );
}

export function CodeBlock({ snippets, nested = false }: { snippets: readonly [CodeSnippet, ...CodeSnippet[]]; nested?: boolean }) {
  const [selected, setSelected] = useState(snippets[0].language);
  const active = snippets.find(({ language }) => language === selected) ?? snippets[0];
  const frame = cn("min-w-0", nested ? "border bg-card" : "prts-frame");
  const toolbar = "flex h-9 items-center justify-between gap-1 border-b px-3";

  if (snippets.length === 1) {
    return (
      <div className={frame}>
        <div className={toolbar}><span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{active.language}</span><CopyButton value={active.code} /></div>
        <Code code={active.code} />
      </div>
    );
  }

  return (
    <Tabs value={active.language} onValueChange={setSelected} className={cn(frame, "gap-0")}>
      <div className={toolbar}>
        <TabsList variant="line" aria-label="代码语言">
          {snippets.map(({ language }) => <TabsTrigger key={language} value={language} className="font-mono text-xs tracking-wide after:bg-primary">{language}</TabsTrigger>)}
        </TabsList>
        <CopyButton key={active.language} value={active.code} />
      </div>
      {snippets.map(({ language, code }) => <TabsContent key={language} value={language} className="min-w-0"><Code code={code} /></TabsContent>)}
    </Tabs>
  );
}
