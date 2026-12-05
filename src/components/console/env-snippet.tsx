import { CodeBlock } from "@/components/prts/code-block";

export function EnvSnippet({ apiUrl }: { apiUrl: string }) {
  const placeholder = "<粘贴签发时复制的 Token>";
  return (
    <>
      <CodeBlock snippets={[
        { language: "BASH", code: `export PRTS_API_URL="${apiUrl}"\nexport PRTS_API_KEY="${placeholder}"` },
        { language: "POWERSHELL", code: `$env:PRTS_API_URL = "${apiUrl}"\n$env:PRTS_API_KEY = "${placeholder}"` },
        { language: ".ENV", code: `PRTS_API_URL=${apiUrl}\nPRTS_API_KEY=${placeholder}` },
      ]} />
      <p className="mt-3 text-xs text-muted-foreground">不要把 Token 提交到代码仓库。CI 中请使用加密的 Secret。</p>
    </>
  );
}
