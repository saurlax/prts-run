import { LogIn } from "lucide-react";
import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOperator } from "@/lib/operator";

export function AuthStatusSkeleton() {
  return <Skeleton className="h-8 w-14 max-[359px]:w-9 sm:w-[136px]" aria-label="加载登录状态" aria-busy="true" />;
}

export async function AuthStatus() {
  const operator = await getOperator();
  if (!operator) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <Link href="/login" aria-label="登录" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <LogIn className="size-4 min-[360px]:hidden" aria-hidden /><span className="hidden min-[360px]:inline">LOGIN</span>
        </Link>
        <span className="hidden sm:block"><Link href="/register" className={buttonVariants({ size: "sm" })}>REGISTER</Link></span>
      </div>
    );
  }

  const { name, image } = operator;
  return (
    <div className="flex items-center gap-1">
      <Link href="/console" className="flex h-8 items-center gap-2 border px-2 hover:bg-muted" aria-label={`打开 ${name} 的控制台`}>
        {image ? (
          // OAuth providers supply arbitrary avatar hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={20} height={20} referrerPolicy="no-referrer" className="size-5 rounded-full object-cover" />
        ) : <span className="grid size-5 place-items-center rounded-full bg-secondary text-xs" aria-hidden>{Array.from(name)[0]?.toUpperCase()}</span>}
        <span className="hidden max-w-32 truncate font-mono text-xs sm:inline">@{name}</span>
      </Link>
      <SignOutButton />
    </div>
  );
}
