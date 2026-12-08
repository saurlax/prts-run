export default function LoadingRun() {
  return <div aria-busy="true" className="mx-auto w-full max-w-7xl space-y-8 px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    <span className="sr-only">正在载入评测</span>
    <div className="prts-skeleton h-24 max-w-lg" />
    <div className="prts-skeleton h-32" />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: 10 }, (_, index) => <div key={index} className="prts-skeleton h-22" />)}
    </div>
  </div>;
}
