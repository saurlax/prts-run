export function SiteFooter() {
  return (
    <footer className="border-t">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 px-4 py-4 text-xs text-muted-foreground sm:px-6">
        <span className="font-mono">© PRTS.RUN</span><span>·</span><span>非官方粉丝项目，与 Hypergryph 无关联</span><span>·</span>
        <a href="https://github.com/saurlax/prts-run" className="underline-offset-4 hover:text-foreground hover:underline">GitHub</a>
      </p>
    </footer>
  );
}
