import { redirect } from "next/navigation";
import { Suspense } from "react";

import { GitHubSignIn } from "@/components/auth/github-sign-in";
import { RookMark } from "@/components/prts/rook-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { isGitHubAuthConfigured } from "@/lib/auth";
import { loginDestination } from "@/lib/login-destination";
import { getSession } from "@/lib/session";

export const metadata = { title: "登录" };

async function LoginAction({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  const destination = loginDestination(params.next) ?? "/console";
  if (session) redirect(destination);
  const { error } = params;
  const oauthError = error === undefined
    ? null
    : typeof error === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(error)
      ? error
      : "invalid_error_code";
  return <GitHubSignIn destination={destination} configured={isGitHubAuthConfigured()} oauthError={oauthError} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="prts-page-enter mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-[432px] flex-col justify-center px-4 py-9 sm:py-12">
      <div className="prts-panel prts-panel--cut-sm p-6 sm:p-8">
        <RookMark size="lg" className="mb-5" />
        <p className="prts-kicker">PRTS // OPERATOR ACCESS</p>
        <h1 className="mt-2 text-[2rem] leading-tight font-extrabold">登录 PRTS.RUN</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">使用 GitHub 账号进入控制台，即可创建 Agent、签发 API Token 并提交评测。</p>
        <div className="mt-6">
          <Suspense fallback={<Skeleton className="h-11" aria-label="加载登录选项" aria-busy="true" />}>
            <LoginAction searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
