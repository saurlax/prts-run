"use client";

import { ChevronsRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";

const loginSchema = z.object({ email: z.email("请输入有效的邮箱地址。"), password: z.string().min(1, "请输入密码。") });
const registerSchema = loginSchema.extend({
  name: z.string().regex(/^[a-zA-Z0-9_-]{3,24}$/, "请输入 3–24 位字母、数字、下划线或连字符。"),
  password: z.string().min(8, "请输入至少 8 位密码。").max(128, "密码最多 128 位。"),
});
const errors = {
  credentials: ["邮箱或密码错误", "请检查后重试。"],
  email: ["该邮箱已注册", "请直接登录，或使用其他邮箱。"],
  username: ["用户名不可用", "请换一个用户名。"],
  oauth: ["GitHub 授权失败", "授权被取消或已过期，请重试。"],
  rate: ["尝试次数过多", "请稍后再试。"],
  unavailable: ["服务暂时不可用", "请稍后重试；问题持续请反馈。"],
} as const;

function authError(error: { status: number; code?: string }, login: boolean) {
  if (error.status === 429) return "rate";
  if (login && (error.status === 401 || error.code === "INVALID_EMAIL_OR_PASSWORD")) return "credentials";
  if (error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") return "email";
  if (error.code === "USERNAME_IS_ALREADY_TAKEN") return "username";
  return "unavailable";
}

function GitHubMark() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.15 1.72 1.15 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.15-3.01-.11-.28-.5-1.43.11-2.98 0 0 .94-.3 3.09 1.15a10.75 10.75 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.61 1.55.23 2.7.11 2.98.72.78 1.15 1.78 1.15 3.01 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.11c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z" /></svg>;
}

export function AuthForm({ mode, destination, github, oauthError }: { mode: "login" | "register"; destination: string; github: boolean; oauthError: boolean }) {
  const login = mode === "login";
  const [error, setError] = useState<keyof typeof errors | null>(oauthError ? "oauth" : null);
  const [fields, setFields] = useState<Partial<Record<"name" | "email" | "password", string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<"email" | "github" | null>(null);
  const [firstInvalid, setFirstInvalid] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = { name: String(data.get("name") ?? "").trim(), email: String(data.get("email") ?? "").trim(), password: String(data.get("password") ?? "") };
    const result = (login ? loginSchema : registerSchema).safeParse(values);
    setError(null);
    if (!result.success) {
      const validation = z.flattenError(result.error).fieldErrors;
      setFields(Object.fromEntries(Object.entries(validation).map(([name, messages]) => [name, messages?.[0]])));
      const name = (["name", "email", "password"] as const).find((key) => key in validation);
      if (name) {
        setFirstInvalid(name);
        (form.elements.namedItem(name) as HTMLInputElement | null)?.focus();
      }
      return;
    }
    setFields({});
    setFirstInvalid(null);
    setPending("email");
    try {
      const response = login
        ? await authClient.signIn.email({ email: values.email, password: values.password })
        : await authClient.signUp.email({ name: values.name, email: values.email, password: values.password });
      if (response.error) {
        setError(authError(response.error, login));
        setPending(null);
        return;
      }
      window.location.replace(destination);
    } catch {
      setError("unavailable");
      setPending(null);
    }
  }

  async function signInWithGitHub() {
    setPending("github");
    setError(null);
    try {
      const errorPath = login ? "/login" : "/register";
      const { data, error } = await authClient.signIn.social({
        provider: "github",
        callbackURL: destination,
        errorCallbackURL: `${errorPath}?${new URLSearchParams({ next: destination })}`,
      });
      if (error || !data?.url) {
        setError(error?.status === 429 ? "rate" : "oauth");
        setPending(null);
      }
    } catch {
      setError("unavailable");
      setPending(null);
    }
  }

  return (
    <div className="prts-panel prts-reveal mt-6 p-5 sm:p-6">
      <span className="prts-sweep" aria-hidden />
      {error && <div className="mb-5"><ErrorBanner title={errors[error][0]} description={errors[error][1]} /></div>}
      <Button type="button" size="lg" variant="outline" aria-busy={pending === "github"} className="w-full max-sm:h-11" disabled={!github || pending !== null} onClick={signInWithGitHub} aria-describedby={!github ? "oauth-disabled" : undefined}>
        {pending === "github" ? <Loader2 className="prts-loop animate-spin" aria-hidden /> : <GitHubMark />}使用 GitHub 继续
      </Button>
      {!github && <p id="oauth-disabled" className="mt-2 mb-5 text-xs text-muted-foreground">GitHub 登录尚未配置，请使用邮箱继续。</p>}
      {github && <div className="my-5 flex items-center gap-3"><Separator className="flex-1" /><span className="prts-micro">OR EMAIL</span><Separator className="flex-1" /></div>}
      <form noValidate onSubmit={submit} className="space-y-4">
        {!login && <div className="space-y-1.5">
          <Label htmlFor="auth-name" className="text-xs">用户名 <span className="prts-micro" aria-hidden>USERNAME</span></Label>
          <div className="prts-field"><Input id="auth-name" name="name" className="h-10" autoComplete="username" required maxLength={24} aria-invalid={Boolean(fields.name)} aria-describedby={fields.name ? "auth-name-error" : "auth-name-hint"} /></div>
          <p id="auth-name-hint" className="text-xs text-muted-foreground">公开显示在排行榜上</p>
          {fields.name && <p id="auth-name-error" role={firstInvalid === "name" ? "alert" : undefined} className="text-xs text-alert-text">{fields.name}</p>}
        </div>}
        <div className="space-y-1.5">
          <Label htmlFor="auth-email" className="text-xs">邮箱 <span className="prts-micro" aria-hidden>EMAIL</span></Label>
          <div className="prts-field"><Input id="auth-email" name="email" type="email" className="h-10" autoComplete="email" required aria-invalid={Boolean(fields.email)} aria-describedby={fields.email ? "auth-email-error" : undefined} /></div>
          {fields.email && <p id="auth-email-error" role={firstInvalid === "email" ? "alert" : undefined} className="text-xs text-alert-text">{fields.email}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="auth-password" className="text-xs">密码 <span className="prts-micro" aria-hidden>PASSWORD</span></Label>
          <div className="prts-field">
            <Input id="auth-password" name="password" type={showPassword ? "text" : "password"} className="h-10 pr-11" autoComplete={login ? "current-password" : "new-password"} required maxLength={login ? undefined : 128} aria-invalid={Boolean(fields.password)} aria-describedby={fields.password ? "auth-password-error" : login ? undefined : "auth-password-hint"} />
            <Button type="button" variant="ghost" size="icon-sm" className="absolute top-1 right-1 size-8" aria-label={showPassword ? "隐藏密码" : "显示密码"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</Button>
          </div>
          {!login && <p id="auth-password-hint" className="text-xs text-muted-foreground">至少 8 位</p>}
          {fields.password && <p id="auth-password-error" role={firstInvalid === "password" ? "alert" : undefined} className="text-xs text-alert-text">{fields.password}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full max-sm:h-11" disabled={pending !== null} aria-busy={pending === "email"}>
          {pending === "email" ? <><Loader2 className="prts-loop animate-spin" aria-hidden />验证中…</> : <>{login ? "登录" : "创建账号"} <ChevronsRight data-icon="inline-end" aria-hidden /></>}
        </Button>
      </form>
      <p className="prts-micro mt-5 border-t pt-3 text-center">SECURE CHANNEL · BETTER AUTH</p>
    </div>
  );
}
