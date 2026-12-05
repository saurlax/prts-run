import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOperator } from "@/lib/operator";

export function AuthStatusSkeleton() {
  return <Skeleton className="h-8 w-14 sm:w-[136px]" aria-label="加载登录状态" aria-busy="true" />;
}

export async function AuthStatus() {
  const operator = await getOperator();
  if (!operator) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/login" />} className="h-8">LOGIN</Button>
        <Button size="sm" nativeButton={false} render={<Link href="/register" />} className="hidden h-8 sm:inline-flex">REGISTER</Button>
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
