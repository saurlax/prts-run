import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOperator } from "@/lib/operator";

const avatarClassName = "size-7 shrink-0 rounded-full transition-shadow group-hover:ring-2 group-hover:ring-primary/60 group-focus-visible:ring-2 group-focus-visible:ring-ring";

export function AuthStatusSkeleton() {
  return (
    <div className="prts-header-action flex min-w-11 items-center justify-center gap-2 lg:w-24" aria-label="加载登录状态" aria-busy="true">
      <Skeleton className="size-7 shrink-0 rounded-full" />
      <Skeleton className="hidden h-3 w-14 lg:block" />
    </div>
  );
}

export async function AuthStatus() {
  const operator = await getOperator();
  if (!operator) {
    return (
      <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm", className: "prts-header-action" })}>
        <span className="leading-none [text-box:trim-both_text]"><span className="hidden lg:inline">GitHub&nbsp;</span>登录</span>
      </Link>
    );
  }

  const { name, image } = operator;
  return (
    <div className="flex items-center gap-1">
      <Link href="/console" className="prts-header-action group flex items-center justify-center gap-2 focus-visible:outline-none max-lg:min-w-11" aria-label={`打开 ${name} 的控制台`}>
        {image ? (
          // OAuth providers supply arbitrary avatar hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={28} height={28} referrerPolicy="no-referrer" className={`${avatarClassName} object-cover`} />
        ) : <span className={`${avatarClassName} grid place-items-center bg-secondary text-xs`} aria-hidden>{Array.from(name)[0]?.toUpperCase()}</span>}
        <span className="hidden max-w-32 truncate font-mono text-xs lg:inline">@{name}</span>
      </Link>
      <div className="hidden lg:block"><SignOutButton /></div>
    </div>
  );
}
