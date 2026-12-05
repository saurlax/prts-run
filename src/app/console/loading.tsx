import { ConsoleSkeleton } from "@/components/console/console-skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <p className="prts-kicker">OPERATOR CONSOLE</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">开发者控制台</h1>
      <ConsoleSkeleton />
    </div>
  );
}
