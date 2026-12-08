import { SpectatorSkeleton } from "@/components/spectator/spectator-states";

export default function LoadingMatch() {
  return <div className="mx-auto w-full max-w-7xl space-y-5 px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
    <div className="prts-skeleton h-22 max-w-md" /><SpectatorSkeleton />
  </div>;
}
