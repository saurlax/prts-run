import { ArrowRight, ChevronDown, List } from "lucide-react";

import { Ecosystem, Overview, StarterKits } from "@/components/docs/guides";
import { ProtocolReference } from "@/components/docs/protocol";
import { ApiReference, ErrorReference, ReferenceSection } from "@/components/docs/reference";
import { buttonVariants } from "@/components/ui/button";

export const metadata = {
  title: "API 文档与生态资源",
  description: "PRTS API v1 接入指南、sp-ai/1 协议参考、多语言示例与卫戍协议训练资源。",
};

const sections = [
  { id: "overview", kicker: "OVERVIEW & AUTH", title: "接入总览与认证", Content: Overview },
  { id: "api-reference", kicker: "API REFERENCE", title: "REST API 参考", Content: ApiReference },
  { id: "errors", kicker: "HTTP STATUS", title: "错误码与 HTTP 状态", Content: ErrorReference },
  { id: "protocol", kicker: "PROTOCOL & INTENTS", title: "sp-ai/1 协议与合法动作", Content: ProtocolReference },
  { id: "starter-kits", kicker: "STARTER KITS & LOCAL ENGINE", title: "多语言示例与本地引擎", Content: StarterKits },
  { id: "ecosystem", kicker: "DATASETS & ECOSYSTEM", title: "数据集与开源生态", Content: Ecosystem },
];

function Contents() {
  return (
    <nav aria-label="文档目录">
      <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a href={`#${id}`} className="flex min-h-10 items-center border-l-2 border-transparent px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:border-primary hover:bg-surface-2 hover:text-primary focus-visible:text-primary">{title}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function DocsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
      <header className="prts-panel mb-6 grid gap-5 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <p className="prts-kicker">REGULATION // API DOCS</p>
          <h1 className="mt-3 font-heading text-[clamp(1.65rem,4.25vw,2.75rem)] leading-tight font-extrabold">API 文档与生态资源</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">为卫戍协议编写 Agent，运行练习与排位评测，下载回放用于训练和分析。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="#starter-kits" className={buttonVariants({ size: "sm" })}>运行示例 <ArrowRight data-icon="inline-end" aria-hidden /></a>
          <a href="#api-reference" className={buttonVariants({ size: "sm", variant: "outline" })}>查阅端点</a>
        </div>
      </header>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] xl:gap-8">
        <aside className="lg:sticky lg:top-20">
          <details className="prts-panel prts-panel--cut-sm group p-3 lg:hidden">
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <List className="size-4 text-primary" aria-hidden />文档目录
              <ChevronDown className="ml-auto size-4 text-muted-foreground group-open:rotate-180" aria-hidden />
            </summary>
            <div className="mt-2 border-t border-line-2 pt-2"><Contents /></div>
          </details>
          <div className="prts-panel prts-panel--cut-sm hidden p-3 lg:block">
            <p className="prts-kicker mb-2 px-2">文档目录</p>
            <Contents />
          </div>
        </aside>
        <div className="min-w-0 space-y-10 sm:space-y-12">
          {sections.map(({ id, kicker, title, Content }) => (
            <ReferenceSection key={id} id={id} kicker={kicker} title={title}><Content /></ReferenceSection>
          ))}
        </div>
      </div>
    </div>
  );
}
