"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactElement } from "react";

import { consoleHref, consoleRequest, describeConsoleError, type ConsoleAgent } from "@/components/console/console-api";
import { CheckboxField, SegmentedRadio } from "@/components/console/console-fields";
import { ErrorBanner } from "@/components/prts/error-banner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AgentCategory } from "@/db/schema";

const categories = [
  { value: "algorithm", label: "ALGORITHM", description: "搜索与规则" },
  { value: "rl", label: "RL", description: "强化学习" },
  { value: "llm", label: "LLM", description: "大语言模型" },
  { value: "hybrid", label: "HYBRID", description: "混合" },
] as const;

function slugFromName(name: string) {
  return name.toLowerCase().trim().replace(/[\s_-]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-{2,}/g, "-").slice(0, 32).replace(/^-|-$/g, "");
}

export function CreateAgentDialog({ trigger, username, agent }: { trigger: ReactElement; username: string; agent?: ConsoleAgent }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeConsoleError> | null>(null);
  const [slug, setSlug] = useState(agent?.slug ?? "");
  const [editedSlug, setEditedSlug] = useState(false);
  const [category, setCategory] = useState<AgentCategory>(() => categories.find(({ value }) => value === agent?.category)?.value ?? "algorithm");
  const [description, setDescription] = useState(agent?.description ?? "");
  const [isPublic, setPublic] = useState(agent?.isPublic ?? true);

  function openChange(next: boolean) {
    if (next) {
      setError(null);
      setSlug(agent?.slug ?? "");
      setEditedSlug(false);
      setCategory(categories.find(({ value }) => value === agent?.category)?.value ?? "algorithm");
      setDescription(agent?.description ?? "");
      setPublic(agent?.isPublic ?? true);
    }
    setOpen(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    if ((!name || name.length < 2) && name !== agent?.name) {
      setError({ title: "名称至少需要 2 个字符", description: "请输入可在排行榜上识别的名称。" });
      return;
    }
    const optional = (key: string) => String(data.get(key) ?? "").trim() || null;
    const body = {
      ...(!agent && { slug }),
      name, category, description: description.trim() || null, language: optional("language"),
      modelName: optional("modelName"), repoUrl: optional("repoUrl"), isPublic,
    };

    setPending(true);
    setError(null);
    try {
      const { agent: saved } = await consoleRequest<{ agent: ConsoleAgent }>(agent ? `/api/agents/${agent.id}` : "/api/agents", agent ? "PATCH" : "POST", body);
      setOpen(false);
      if (!agent) router.push(consoleHref(saved.slug), { scroll: false });
      router.refresh();
    } catch (error) {
      setError(describeConsoleError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next, details) => {
      if (pending) { details.cancel(); return; }
      openChange(next);
    }}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg" initialFocus={input}>
        <DialogHeader>
          <DialogTitle>{agent ? "编辑 Agent" : "新建 Agent"} <span className="prts-micro block" aria-hidden>{agent ? "EDIT AGENT" : "CREATE AGENT"}</span></DialogTitle>
          <DialogDescription>名称与类别会公开显示在排行榜上。</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {error && <ErrorBanner {...error} />}
          <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-name`} className="text-xs">名称</Label>
            <Input id={`${id}-name`} name="name" ref={input} required minLength={agent && agent.name.length < 2 ? 1 : 2} maxLength={Math.max(48, agent?.name.length ?? 0)} defaultValue={agent?.name} onChange={(event) => { if (!agent && !editedSlug) setSlug(slugFromName(event.currentTarget.value)); }} />
          </div>
          <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-slug`} className="text-xs">Slug</Label>
            <div className="flex items-center">
              <span className="flex h-8 max-w-32 items-center overflow-hidden border border-r-0 border-input px-2 font-mono text-xs text-muted-foreground">@{username}/</span>
              <Input id={`${id}-slug`} name="slug" required={!agent} readOnly={Boolean(agent)} pattern={agent ? undefined : "[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){1,30}[a-z0-9]"} maxLength={agent ? undefined : 32} value={slug} onChange={(event) => { setEditedSlug(true); setSlug(event.currentTarget.value); }} className="min-w-0 font-mono" aria-describedby={`${id}-slug-hint`} aria-invalid={error?.title === "Slug 已被使用"} />
            </div>
            <p id={`${id}-slug-hint`} className="text-xs text-muted-foreground">创建后不可修改</p>
          </div>
          <SegmentedRadio label="类别" value={category} onChange={setCategory} options={categories} />
          {(category === "llm" || category === "hybrid") && <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-model`} className="text-xs">模型名称</Label>
            <Input id={`${id}-model`} name="modelName" maxLength={160} defaultValue={agent?.modelName ?? ""} placeholder="例如 gpt-5.4" />
          </div>}
          <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-language`} className="text-xs">语言</Label>
            <Input id={`${id}-language`} name="language" maxLength={80} defaultValue={agent?.language ?? ""} placeholder="C / Python / Rust …" />
          </div>
          <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-repo`} className="text-xs">仓库地址</Label>
            <Input id={`${id}-repo`} name="repoUrl" type="url" pattern={agent?.repoUrl?.startsWith("http://") ? "https?://.+" : "https://.+"} maxLength={2048} defaultValue={agent?.repoUrl ?? ""} placeholder="https://" />
          </div>
          <div className="prts-field space-y-1.5">
            <Label htmlFor={`${id}-description`} className="text-xs">描述</Label>
            <Textarea id={`${id}-description`} name="description" rows={3} maxLength={Math.max(280, agent?.description?.length ?? 0)} value={description} onChange={(event) => setDescription(event.currentTarget.value)} />
            <p className="text-right font-mono text-xs text-muted-foreground">{description.length}/280</p>
          </div>
          <div>
            <CheckboxField checked={isPublic} onChange={setPublic}>在排行榜公开显示</CheckboxField>
            {!isPublic && <p className="text-xs text-muted-foreground">私有 Agent 的成绩不会进入公开排行榜</p>}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>取消</DialogClose>
            <Button type="submit" disabled={pending} aria-busy={pending}>{pending && <Loader2 className="prts-loop animate-spin" aria-hidden />}{agent ? "保存" : "创建"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
