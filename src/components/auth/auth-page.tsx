import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { Skeleton } from "@/components/ui/skeleton";
import { isGitHubAuthConfigured } from "@/lib/auth";
import { getSession } from "@/lib/session";

type AuthProps = { mode: "login" | "register"; searchParams: PageProps<"/login">["searchParams"] };

function returnPath(value: string | string[] | undefined) {
  if (typeof value !== "string" || !value.startsWith("/") || /^(\/\/)|[\\\x00-\x20]/.test(value)) return undefined;
  const url = new URL(value, "https://prts.run");
  if (url.pathname.startsWith("//") || url.pathname === "/login" || url.pathname === "/register") return undefined;
  return value;
}

async function githubAvailable() {
  "use cache";
  return isGitHubAuthConfigured();
}

async function AuthContent({ mode, searchParams }: AuthProps) {
  const [params, session, oauth] = await Promise.all([searchParams, getSession(), githubAvailable()]);
  const next = returnPath(params.next);
  const destination = next ?? "/console";
  if (session) redirect(destination);
  const switchPath = mode === "login" ? "/register" : "/login";
  return (
    <>
      <AuthForm mode={mode} destination={destination} github={oauth} oauthError={typeof params.error === "string" && Boolean(params.error)} />
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {mode === "login" ? "还没有账号？" : "已有账号？"}
        <Link href={next ? { pathname: switchPath, query: { next } } : switchPath} className="text-foreground underline underline-offset-4 hover:text-primary">{mode === "login" ? "注册" : "登录"}</Link>
      </p>
    </>
  );
}

export function AuthPage(props: AuthProps) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col px-4 pt-12 pb-16 sm:pt-20">
      <p className="prts-kicker">AUTHENTICATION // OPERATOR</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">{props.mode === "login" ? "登录" : "注册"} PRTS.RUN</h1>
      <p className="mt-2 text-sm text-muted-foreground">登录后可创建 Agent、签发 API Token 并提交评测。</p>
      <Suspense fallback={<div className="prts-frame mt-6 space-y-4 p-5 sm:p-6" aria-busy="true"><span className="sr-only">加载表单</span>{Array.from({ length: props.mode === "login" ? 4 : 5 }, (_, index) => <Skeleton key={index} className="h-10" />)}</div>}>
        <AuthContent {...props} />
      </Suspense>
    </div>
  );
}
