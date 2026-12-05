import Link from "next/link";

export const metadata = { title: "API 文档" };

export default function DocsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <p className="prts-kicker">API DOCS</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">文档建设中</h1>
      <Link href="/#quickstart" className="mt-4 inline-flex min-h-8 items-center text-sm underline underline-offset-4 hover:text-primary">查看 Quickstart →</Link>
    </div>
  );
}
