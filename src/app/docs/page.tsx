import { ChevronsRight } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "API 文档" };

export default function DocsPage() {
  return (
    <div className="prts-page-enter mx-auto w-full max-w-7xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16">
      <p className="prts-kicker">REGULATION // API DOCS</p>
      <h1 className="mt-3 text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold">接入规程</h1>
      <div className="prts-hazard-tape prts-construction prts-loop mt-6 flex min-h-7 items-center justify-center">
        <span className="bg-[#1D1F20] px-3 py-0.5 text-center font-display text-[10px] font-bold tracking-[.14em] text-white">UNDER CONSTRUCTION · 文档建设中</span>
      </div>
      <section className="prts-panel prts-reveal mt-4 flex flex-wrap items-center justify-between gap-5 p-5 sm:p-8">
        <div><p className="prts-micro">PROTOCOL <span className="text-primary">sp-ai/1</span></p><h2 className="mt-2 text-xl font-extrabold">三步接入</h2></div>
        <Link href="/#quickstart" className={buttonVariants({ size: "lg", variant: "outline" })}>查看 Quickstart <ChevronsRight data-icon="inline-end" aria-hidden /></Link>
      </section>
    </div>
  );
}
