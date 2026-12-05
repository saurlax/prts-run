"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";

import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const errors = {
  oauth: ["GitHub 授权失败", "请重新尝试 GitHub 登录。"],
  rate: ["尝试次数过多", "请稍后再试。"],
  unavailable: ["服务暂时不可用", "请稍后重试。"],
} as const;

const oauthDescriptions = new Map([
  ["state_mismatch", "授权状态已过期或校验不匹配，请重新发起登录。"],
  ["access_denied", "已取消 GitHub 授权。"],
  ["no_code", "GitHub 未返回授权码，请重新发起登录。"],
  ["unable_to_get_user_info", "无法读取 GitHub 账号信息，请重新授权。"],
  ["internal_server_error", "登录服务处理授权时出错，请稍后重试。"],
]);

function GitHubMark() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.15 1.72 1.15 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.15-3.01-.11-.28-.5-1.43.11-2.98 0 0 .94-.3 3.09 1.15a10.75 10.75 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.61 1.55.23 2.7.11 2.98.72.78 1.15 1.78 1.15 3.01 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.11c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z" /></svg>;
}

export function GitHubSignIn({ destination, configured, oauthError }: {
  destination: string;
  configured: boolean;
  oauthError: string | null;
}) {
  const [error, setError] = useState<keyof typeof errors | "callback" | null>(oauthError ? "callback" : null);
  const [pending, setPending] = useState(false);
  const callbackCode = error === "callback" ? oauthError : null;
  const banner = error === "callback"
    ? [errors.oauth[0], oauthDescriptions.get(oauthError ?? "") ?? errors.oauth[1]]
    : error && errors[error];

  async function signIn() {
    setPending(true);
    setError(null);
    try {
      const { data, error } = await authClient.signIn.social({
        provider: "github",
        callbackURL: destination,
        errorCallbackURL: `/login?${new URLSearchParams({ next: destination })}`,
      });
      if (!error && data?.url) return;
      setError(error?.status === 429 ? "rate" : "oauth");
    } catch {
      setError("unavailable");
    }
    setPending(false);
  }

  return (
    <>
      {banner && (
        <div className="mb-4">
          <ErrorBanner title={banner[0]} description={banner[1]} code={callbackCode ? `ERR_OAUTH // ${callbackCode}` : undefined} />
        </div>
      )}
      <Button type="button" size="lg" className="w-full" aria-busy={pending}
        disabled={!configured || pending} aria-describedby={configured ? undefined : "oauth-disabled"} onClick={signIn}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <GitHubMark />}
        使用 GitHub 登录
      </Button>
      {!configured && <p id="oauth-disabled" className="mt-3 text-sm text-muted-foreground">当前环境尚未配置 GitHub 登录。请联系站点管理员。</p>}
    </>
  );
}
