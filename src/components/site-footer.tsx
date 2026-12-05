export function SiteFooter() {
  return (
    <footer className="relative mt-6 border-t bg-background/75">
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full h-6 w-full text-line-2" viewBox="0 0 1200 24" preserveAspectRatio="none">
        <path d="M0 24 106 21 193 11 257 18 378 13 444 21 525 16 628 5 735 18 828 8 907 16 991 11 1111 19 1200 22" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-5 text-xs text-muted-foreground sm:px-6">
        <span className="prts-micro">PRTS.RUN // STRONGHOLD PROTOCOL ARENA</span>
        <span>非官方粉丝项目，与 Hypergryph 无关联</span>
        <span><span className="prts-micro">WEB ARENA · sp-ai/1</span><a href="https://github.com/saurlax/prts-run" className="ml-3 text-signal underline-offset-4 hover:underline">GitHub</a></span>
      </div>
    </footer>
  );
}
