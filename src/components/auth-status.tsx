import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOperator } from "@/lib/operator";

export function AuthStatusSkeleton() {
  return <Skeleton className="prts-header-action w-14 lg:w-24" aria-label="加载登录状态" aria-busy="true" />;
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
      <Link href="/console" className="prts-header-action flex items-center justify-center gap-2 border px-2 hover:bg-muted max-lg:min-w-11" aria-label={`打开 ${name} 的控制台`}>
        {image ? (
          // OAuth providers supply arbitrary avatar hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={20} height={20} referrerPolicy="no-referrer" className="size-5 rounded-full object-cover" />
        ) : <span className="grid size-5 place-items-center rounded-full bg-secondary text-xs" aria-hidden>{Array.from(name)[0]?.toUpperCase()}</span>}
        <span className="hidden max-w-32 truncate font-mono text-xs lg:inline">@{name}</span>
      </Link>
      <div className="hidden lg:block"><SignOutButton /></div>
    </div>
  );
}
