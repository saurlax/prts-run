export default function LoadingAgent() {
  return <div aria-busy="true" className="mx-auto w-full max-w-7xl space-y-8 px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    <span className="sr-only">正在载入 Agent 详情</span>
    <div className="prts-skeleton h-24 max-w-lg" />
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="prts-skeleton h-32" />
      <div className="prts-skeleton h-32" />
    </div>
    <div className="prts-skeleton h-40" />
  </div>;
}
