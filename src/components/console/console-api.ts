import type { listTokens } from "@/lib/console-agents";
import type { Agent } from "@/db/schema";

export type ConsoleAgent = Pick<Agent, "id" | "slug" | "name" | "category" | "description" | "language" | "modelName" | "repoUrl" | "isPublic">;
export type ConsoleToken = Awaited<ReturnType<typeof listTokens>>[number];

export class ConsoleRequestError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function consoleRequest<T = void>(path: string, method: "POST" | "PATCH" | "DELETE", body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    cache: "no-store",
  });
  if (!response.ok) {
    const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
    throw new ConsoleRequestError(data?.error?.code ?? "request_failed");
  }
  return response.status === 204 ? undefined as T : response.json();
}

export function describeConsoleError(error: unknown) {
  const code = error instanceof ConsoleRequestError ? error.code : undefined;
  switch (code) {
    case "slug_taken": return { title: "Slug 已被使用", description: "请选择另一个 Slug。" };
    case "invalid_input": return { title: "输入有误", description: "请检查字段后重试。" };
    case "unauthorized": return { title: "会话已失效", description: "请重新登录后重试。" };
    case "agent_not_found": return { title: "Agent 已不可用", description: "请刷新控制台查看当前列表。" };
    default: return { title: "服务暂时不可用", description: "请稍后重试；问题持续请反馈。" };
  }
}

export function consoleHref(slug: string) {
  return `/console?${new URLSearchParams({ agent: slug })}`;
}
