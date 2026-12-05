"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from "react";

import { consoleRequest, describeConsoleError, type ConsoleAgent } from "@/components/console/console-api";
import { CheckboxField, SegmentedRadio } from "@/components/console/console-fields";
import { CodeBlock } from "@/components/prts/code-block";
import { CopyButton } from "@/components/prts/copy-button";
import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiTokenScope } from "@/db/schema";

const scopeOptions = [
  { scope: "eval:practice", description: "提交练习赛", soon: false },
  { scope: "eval:ranked", description: "提交计入排行榜的评测", soon: false },
  { scope: "replay:read", description: "读取对局回放", soon: false },
  { scope: "sandbox:submit", description: "提交沙箱验证", soon: true },
] as const;
const periods = [
  { value: "30", label: "30 天" }, { value: "90", label: "90 天" },
  { value: "365", label: "1 年" }, { value: "never", label: "永不" },
] as const;
type Period = (typeof periods)[number]["value"];

export function IssueTokenDialog({ agent, apiUrl, trigger }: { agent: ConsoleAgent; apiUrl: string; trigger: ReactElement }) {
  const router = useRouter();
  const id = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeConsoleError> | null>(null);
  const [scopes, setScopes] = useState<ApiTokenScope[]>(["eval:practice", "eval:ranked"]);
  const [period, setPeriod] = useState<Period>("90");
  const [plaintext, setPlaintext] = useState<string | null>(null);
  const [ack, setAck] = useState(false);

  useEffect(() => {
    if (plaintext) {
      keyInput.current?.focus();
      keyInput.current?.select();
    }
  }, [plaintext]);

  function close() {
    setOpen(false);
    if (plaintext !== null) {
      setPlaintext(null);
      setAck(false);
      router.refresh();
    }
  }

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !scopes.length) return;
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) {
      setError({ title: "请输入 Token 名称", description: "名称用于在控制台中识别该 Token。" });
      return;
    }
    const expiresAt = period === "never" ? null : new Date(Date.now() + Number(period) * 86_400_000).toISOString();
    setPending(true);
    setError(null);
    try {
      const result = await consoleRequest<{ plaintext: string }>(`/api/agents/${agent.id}/tokens`, "POST", { name, scopes, expiresAt });
      setPlaintext(result.plaintext);
    } catch (error) {
      setError(describeConsoleError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} disablePointerDismissal={pending || (plaintext !== null && !ack)} onOpenChange={(next, details) => {
      if (!next) {
        if (pending || (plaintext !== null && !ack)) { details.cancel(); return; }
        close();
        return;
      }
      setError(null);
      setScopes(["eval:practice", "eval:ranked"]);
      setPeriod("90");
      setOpen(true);
    }}>
      <DialogTrigger render={trigger} />
      <DialogContent initialFocus={nameInput} showCloseButton={plaintext === null} className={plaintext !== null ? "max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg" : "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"}>
        {plaintext !== null ? (
          <>
            <div className="prts-hazard-tape h-2" aria-hidden />
            <div className="min-w-0 space-y-4 p-4">
              <DialogTitle>Token 已签发 <span className="prts-micro block" aria-hidden>TOKEN ISSUED</span></DialogTitle>
              <DialogDescription className="sr-only">请复制并保存此 Token。</DialogDescription>
              <ErrorBanner variant="warning" title="明文只显示这一次" description="关闭后无法再次查看。请立即复制并保存到密码管理器或部署环境变量中；遗失只能吊销后重新签发。" />
              <div>
                <Label htmlFor={`${id}-plaintext`}>API Token</Label>
                <div className="mt-1.5 flex">
                  <Input id={`${id}-plaintext`} ref={keyInput} readOnly value={plaintext} className="h-10 min-w-0 font-mono text-xs" onFocus={(event) => event.currentTarget.select()} />
                  <CopyButton value={plaintext} className="h-10 border border-l-0 px-3" />
                </div>
              </div>
              <CodeBlock nested snippets={[{ language: "bash", code: `export PRTS_API_URL="${apiUrl}"\nexport PRTS_API_KEY="${plaintext}"` }]} />
              <CheckboxField checked={ack} onChange={setAck}>我已安全保存此 Token</CheckboxField>
            </div>
            <DialogFooter className="m-0 px-4 py-3"><Button disabled={!ack} onClick={close}>完成</Button></DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>签发 API Token <span className="prts-micro block" aria-hidden>ISSUE TOKEN</span></DialogTitle>
              <DialogDescription>绑定到 Agent：<strong>{agent.name}</strong>（<span className="font-mono">{agent.slug}</span>）</DialogDescription>
            </DialogHeader>
            <form onSubmit={issue} className="space-y-4">
              {error && <ErrorBanner {...error} />}
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-name`} className="text-xs">名称</Label>
                <div className="prts-field"><Input id={`${id}-name`} name="name" ref={nameInput} required maxLength={48} placeholder="例如 local-dev" /></div>
              </div>
              <fieldset>
                <legend className="mb-1 text-xs font-medium">权限</legend>
                {scopeOptions.map(({ scope, description, soon }) => (
                  <CheckboxField key={scope} checked={scopes.includes(scope)} disabled={soon} onChange={(checked) => setScopes((current) => checked ? [...current, scope] : current.filter((value) => value !== scope))}>
                    <span className="font-mono">{scope}</span><span className="text-muted-foreground">{description}{soon && " · SOON"}</span>
                  </CheckboxField>
                ))}
                {!scopes.length && <p role="status" className="text-xs text-alert-text">至少选择一项权限</p>}
              </fieldset>
              <SegmentedRadio label="有效期" value={period} onChange={setPeriod} options={periods} />
              {period === "never" && <p className="text-xs text-muted-foreground">长期 Token 泄露风险更高，建议定期轮换。</p>}
              <p className="font-mono text-xs text-muted-foreground">120 rpm · 2 并发对局</p>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>取消</DialogClose>
                <Button type="submit" disabled={pending || !scopes.length} aria-busy={pending}>{pending && <Loader2 className="prts-loop animate-spin" aria-hidden />}签发</Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
