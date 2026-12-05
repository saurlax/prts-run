import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { RookMark } from "@/components/prts/rook-mark";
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
        <Link href={next ? { pathname: switchPath, query: { next } } : switchPath} className="text-signal underline underline-offset-4 hover:text-primary">{mode === "login" ? "注册" : "登录"}</Link>
      </p>
    </>
  );
}

export function AuthPage(props: AuthProps) {
  return (
    <div className="prts-page-enter mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-[432px] flex-col justify-center px-4 py-9 sm:py-12">
      <div className="text-center">
        <RookMark size="lg" className="mx-auto mb-4" />
        <div aria-hidden><p className="prts-display">STRONGHOLD PROTOCOL</p><p className="prts-display mt-1 text-primary">{props.mode === "login" ? "ALLIANCE" : "ENLIST"}</p></div>
        <h1 className="mt-4 text-[2rem] leading-tight font-extrabold">{props.mode === "login" ? "登录" : "注册"} PRTS.RUN</h1>
        <p className="mt-2 text-sm text-muted-foreground">登录后可创建 Agent、签发 API Token 并提交评测。</p>
      </div>
      <Suspense fallback={<div className="prts-frame mt-6 space-y-4 p-5 sm:p-6" aria-busy="true"><span className="sr-only">加载表单</span>{Array.from({ length: props.mode === "login" ? 4 : 5 }, (_, index) => <Skeleton key={index} className="h-10" />)}</div>}>
        <AuthContent {...props} />
      </Suspense>
    </div>
  );
}
