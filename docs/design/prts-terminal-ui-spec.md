# PRTS Terminal 设计系统与 V1 界面规格

版本：V1 · 适用代码基线：Next.js 16.5（`cacheComponents: true`）、React 19.3、Tailwind CSS 4.3、shadcn `base-nova`（`@base-ui/react`）、`lucide-react`、`next-themes` 0.4、类名合并使用 `cn` 包（tailwind-merge 兼容）。

本文是实现契约。凡写明数值、类名、文案处直接照做；标注「由 API 契约提供」处 UI 只规定容器，不得自行编造协议内容。

---

## 0. 设计原则

1. **终端，不是游戏 UI 复刻。** 语言来自战术终端：细线框、角标、等宽数字、大写英文标签、警示斜纹。不使用任何游戏立绘、图标、Logo、字体文件或截图。
2. **90° 直角。** `--radius: 0rem`。全部 `rounded-*`（基于 `--radius` 的派生变量）归零；唯一例外是 `rounded-full` 用于状态圆点与头像。
3. **信息密度优先。** 排行榜与控制台是工具界面：行高 40px、等宽表格数字、右对齐数值列，不使用大卡片堆砌。
4. **一个强调色。** 青色 `primary` 承担交互与「当前」；琥珀色 `warning` 只用于不可逆或一次性信息；红色 `destructive` 只用于错误与吊销。三者不混用。
5. **Terminal（暗）为默认，Archive（亮）为可选**，两套主题共享同一组 token 名称，组件内禁止硬编码颜色（`text-cyan-400`、`#xxxxxx` 等一律不允许）。

---

## 1. `globals.css` 完整替换内容

替换 `src/app/globals.css` 全文。token 名称与 shadcn `base-nova` 保持一致，另新增 `--warning`、`--success` 两组语义色及其 `@theme` 映射。

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
  --font-heading: var(--font-geist-sans);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar: var(--sidebar);
  --color-chart-5: var(--chart-5);
  --color-chart-4: var(--chart-4);
  --color-chart-3: var(--chart-3);
  --color-chart-2: var(--chart-2);
  --color-chart-1: var(--chart-1);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-success-foreground: var(--success-foreground);
  --color-success: var(--success);
  --color-warning-foreground: var(--warning-foreground);
  --color-warning: var(--warning);
  --color-destructive: var(--destructive);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
}

/* Archive — light */
:root {
  --radius: 0rem;
  --background: oklch(0.972 0.004 95);
  --foreground: oklch(0.21 0.012 255);
  --card: oklch(0.993 0.002 95);
  --card-foreground: oklch(0.21 0.012 255);
  --popover: oklch(0.993 0.002 95);
  --popover-foreground: oklch(0.21 0.012 255);
  --primary: oklch(0.5 0.115 228);
  --primary-foreground: oklch(0.985 0.003 228);
  --secondary: oklch(0.935 0.005 255);
  --secondary-foreground: oklch(0.25 0.012 255);
  --muted: oklch(0.935 0.005 255);
  --muted-foreground: oklch(0.47 0.012 255);
  --accent: oklch(0.92 0.02 228);
  --accent-foreground: oklch(0.25 0.04 228);
  --destructive: oklch(0.54 0.2 27);
  --warning: oklch(0.78 0.16 78);
  --warning-foreground: oklch(0.22 0.04 70);
  --success: oklch(0.52 0.13 155);
  --success-foreground: oklch(0.985 0.01 155);
  --border: oklch(0.21 0.012 255 / 14%);
  --input: oklch(0.21 0.012 255 / 22%);
  --ring: oklch(0.5 0.115 228);
  --chart-1: oklch(0.5 0.115 228);
  --chart-2: oklch(0.66 0.15 70);
  --chart-3: oklch(0.52 0.13 155);
  --chart-4: oklch(0.5 0.15 295);
  --chart-5: oklch(0.54 0.2 27);
  --sidebar: oklch(0.955 0.004 95);
  --sidebar-foreground: oklch(0.21 0.012 255);
  --sidebar-primary: oklch(0.5 0.115 228);
  --sidebar-primary-foreground: oklch(0.985 0.003 228);
  --sidebar-accent: oklch(0.92 0.02 228);
  --sidebar-accent-foreground: oklch(0.25 0.04 228);
  --sidebar-border: oklch(0.21 0.012 255 / 14%);
  --sidebar-ring: oklch(0.5 0.115 228);
}

/* Terminal — dark (default) */
.dark {
  --background: oklch(0.155 0.008 255);
  --foreground: oklch(0.93 0.006 255);
  --card: oklch(0.192 0.009 255);
  --card-foreground: oklch(0.93 0.006 255);
  --popover: oklch(0.215 0.01 255);
  --popover-foreground: oklch(0.93 0.006 255);
  --primary: oklch(0.82 0.13 212);
  --primary-foreground: oklch(0.17 0.03 230);
  --secondary: oklch(0.255 0.01 255);
  --secondary-foreground: oklch(0.93 0.006 255);
  --muted: oklch(0.235 0.009 255);
  --muted-foreground: oklch(0.7 0.012 255);
  --accent: oklch(0.29 0.03 225);
  --accent-foreground: oklch(0.95 0.01 212);
  --destructive: oklch(0.68 0.19 25);
  --warning: oklch(0.83 0.155 80);
  --warning-foreground: oklch(0.2 0.04 70);
  --success: oklch(0.76 0.15 155);
  --success-foreground: oklch(0.18 0.04 155);
  --border: oklch(1 0 0 / 11%);
  --input: oklch(1 0 0 / 16%);
  --ring: oklch(0.82 0.13 212);
  --chart-1: oklch(0.82 0.13 212);
  --chart-2: oklch(0.83 0.155 80);
  --chart-3: oklch(0.76 0.15 155);
  --chart-4: oklch(0.72 0.14 295);
  --chart-5: oklch(0.68 0.19 25);
  --sidebar: oklch(0.175 0.009 255);
  --sidebar-foreground: oklch(0.93 0.006 255);
  --sidebar-primary: oklch(0.82 0.13 212);
  --sidebar-primary-foreground: oklch(0.17 0.03 230);
  --sidebar-accent: oklch(0.29 0.03 225);
  --sidebar-accent-foreground: oklch(0.95 0.01 212);
  --sidebar-border: oklch(1 0 0 / 11%);
  --sidebar-ring: oklch(0.82 0.13 212);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  html {
    @apply font-sans;
    color-scheme: light;
  }
  html.dark {
    color-scheme: dark;
  }
  body {
    @apply bg-background text-foreground;
    font-feature-settings: "ss01", "cv11";
  }
  ::selection {
    background-color: color-mix(in oklch, var(--primary) 35%, transparent);
  }
  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
}

@layer components {
  /* Tactical frame: 1px hairline box + two primary L-brackets (top-left, bottom-right). */
  .prts-frame {
    position: relative;
    border: 1px solid var(--border);
    background-color: var(--card);
    color: var(--card-foreground);
  }
  .prts-frame::before,
  .prts-frame::after {
    content: "";
    position: absolute;
    width: 10px;
    height: 10px;
    border-color: var(--prts-frame-accent, var(--primary));
    border-style: solid;
    pointer-events: none;
  }
  .prts-frame::before {
    top: -1px;
    left: -1px;
    border-width: 2px 0 0 2px;
  }
  .prts-frame::after {
    right: -1px;
    bottom: -1px;
    border-width: 0 2px 2px 0;
  }

  /* Caution stripes: background only; caller sets height/width. */
  .prts-stripes {
    background-image: repeating-linear-gradient(
      -45deg,
      var(--prts-stripe-color, var(--warning)) 0 6px,
      transparent 6px 12px
    );
  }

  /* Section kicker: mono uppercase label with a 6px primary square marker. */
  .prts-kicker {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--muted-foreground);
  }
  .prts-kicker::before {
    content: "";
    width: 6px;
    height: 6px;
    flex: none;
    background-color: var(--primary);
  }
}
```

### 1.1 Token 使用规则

| 用途 | Token / 类 | 约束 |
| --- | --- | --- |
| 页面底色 | `bg-background` | — |
| 面板、表格容器 | `prts-frame`（内含 `bg-card`） | 同一视区内带角标的框不超过 4 个；嵌套框内层改用 `border bg-card`，不再加角标 |
| 交互主色、当前项、第 1 名 | `primary` | 正文段落不得使用 `text-primary` |
| 一次性 / 不可逆提示 | `warning` + `.prts-stripes` | **Archive 主题下禁止 `text-warning` 用于正文**（对比度不足）；警示文本一律 `text-foreground`，琥珀色只做斜纹、左边线、图标 |
| 错误、吊销 | `destructive` | 文本用 `text-destructive`，背景用 `bg-destructive/10` |
| 成功、ACTIVE、VERIFIED | `success` | 只用于状态圆点、徽章边框与文字 |
| 表格数字 | `font-mono tabular-nums` | 数值列一律右对齐 |

覆盖局部强调色用任意属性：`[--prts-frame-accent:var(--warning)]`、`[--prts-stripe-color:var(--destructive)]`。

### 1.2 字体与字号

沿用 `layout.tsx` 中的 Geist / Geist Mono，不新增字体依赖。中文回退由系统字体承担，不额外配置。

| 角色 | 类 |
| --- | --- |
| 页面 H1 | `text-2xl font-semibold tracking-tight sm:text-3xl` |
| 区块标题 H2 | `text-base font-semibold`，上方配 `.prts-kicker` |
| 正文 | `text-sm`（14px） |
| 辅助说明 | `text-xs text-muted-foreground` |
| 英文战术标签、表头 | `font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground` |
| 代码 | `font-mono text-[13px] leading-6` |

### 1.3 必要的 shadcn 组件调整

`--radius: 0` 已使全部派生圆角归零，无需逐个改 `rounded-*`。只做以下三处修改：

1. `dialog.tsx` → `DialogOverlay`：`bg-black/10` 改为 `bg-black/60`（Terminal 下 10% 遮罩无法区分层级）。
2. `dialog.tsx` → `DialogContent`：`ring-1 ring-foreground/10` 改为 `border border-border`，并追加 `shadow-2xl shadow-black/40`。
3. `button.tsx` → 基础类追加 `font-medium tracking-wide`（已有 `font-medium` 则只加 `tracking-wide`）；`size.lg` 由 `h-9` 改为 `h-10 px-4`，作为表单主按钮尺寸。

允许通过 shadcn CLI 新增以下组件（均基于已安装的 `@base-ui/react`，不引入新 npm 依赖；执行后需确认 `package.json` 依赖未变化）：

```bash
pnpm dlx shadcn@latest add label textarea skeleton alert-dialog separator checkbox
```

---

## 2. 全局布局与主题

### 2.1 `src/app/layout.tsx`

```tsx
<html lang="zh-CN" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
  <body className="flex min-h-full flex-col">
    <ThemeProvider>            {/* src/components/theme-provider.tsx, "use client" */}
      <SiteHeader />           {/* src/components/site-header.tsx, Server Component */}
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />           {/* 单行：© PRTS.RUN · 非官方粉丝项目，与 Hypergryph 无关联 · GitHub */}
    </ThemeProvider>
  </body>
</html>
```

- `metadata.title`: `{ default: "PRTS.RUN — 卫戍协议算法与 Agent 竞技场", template: "%s · PRTS.RUN" }`；`description`: `"卫戍协议（Stronghold Protocol）传统算法、强化学习与 LLM Agent 的在线评测与排行榜平台。"`
- 在 `<body>` 第一个子元素放跳转链接：`<a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">跳到主要内容</a>`。

### 2.2 `ThemeProvider`

```tsx
"use client"
import { ThemeProvider as NextThemesProvider } from "next-themes"

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      themes={["dark", "light"]}
      enableSystem={false}
      storageKey="prts-theme"
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  )
}
```

不跟随系统主题：品牌默认是 Terminal，Archive 是用户主动选择。

### 2.3 顶部导航 `SiteHeader`

结构（Server Component，静态部分进入 static shell）：

```
<header class="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
  <div class="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
    [Brand]  [NavLinks — md 以上]  <div class="ml-auto flex items-center gap-2">[ThemeSwitcher] <Suspense fallback={<AuthStatusSkeleton/>}>[AuthStatus]</Suspense> [MobileMenu — md 以下]</div>
  </div>
  <div class="h-px prts-stripes [--prts-stripe-color:var(--primary)] opacity-40" aria-hidden />   ← 仅 1px 高的青色点状分隔，非警示语义
</header>
```

**Brand**：`<Link href="/" className="flex items-center gap-2 font-mono text-sm font-semibold tracking-[0.2em]">`，内容为 8×8 `bg-primary` 方块 + `PRTS` + `<span className="text-primary">.RUN</span>`。`aria-label="PRTS.RUN 首页"`。

**NavLinks**（`"use client"`，用 `usePathname` 判定当前项）：

| 文案 | href | 当前判定 |
| --- | --- | --- |
| `LEADERBOARD` | `/` | `pathname === "/"` |
| `CONSOLE` | `/console` | `pathname.startsWith("/console")` |
| `API DOCS` | `/docs` | `pathname.startsWith("/docs")` |

- 链接类：`relative inline-flex h-14 items-center px-1 font-mono text-xs tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground`。
- 当前项：追加 `text-foreground`，设置 `aria-current="page"`，并渲染底部指示条 `<span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />`。
- 外层 `<nav aria-label="主导航" className="hidden md:flex md:gap-6">`。
- `/docs` 在 V1 若未实现，仍保留链接，指向的页面渲染「文档建设中」占位，不做 404。

**ThemeSwitcher**（`"use client"`）：两段式分段控件。

```
<div role="group" aria-label="界面主题" class="inline-flex h-8 border">
  <button aria-pressed={mounted && resolvedTheme==="dark"}  onClick={()=>setTheme("dark")}  class="... dark:bg-accent dark:text-accent-foreground"> <TerminalSquare/> <span class="hidden lg:inline">TERMINAL</span></button>
  <button aria-pressed={mounted && resolvedTheme==="light"} onClick={()=>setTheme("light")} class="... bg-accent text-accent-foreground dark:bg-transparent dark:text-muted-foreground"> <BookOpen/> <span class="hidden lg:inline">ARCHIVE</span></button>
</div>
```

- 按钮基础类：`inline-flex items-center gap-1.5 px-2.5 font-mono text-[11px] tracking-[0.12em] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring`；两按钮间 `border-l`。
- **视觉选中态用 `dark:` 变体由 CSS 决定**，因此首帧无闪烁、无需等待挂载；`aria-pressed` 依赖 `useTheme()`，在 `useEffect` 设 `mounted` 前一律为 `false`，避免水合不匹配。
- `lg` 以下只显示图标，按钮必须有 `aria-label="Terminal 暗色主题"` / `"Archive 亮色主题"`。

**AuthStatus**（Server Component，读取 session，必须位于 `<Suspense>` 内，见 §6）：

- 未登录：`<Button variant="ghost" size="sm" render={<Link href="/login" />}>LOGIN</Button>` + `<Button size="sm" render={<Link href="/register" />}>REGISTER</Button>`（`sm` 以下隐藏 REGISTER）。
- 已登录：触发器为 `h-8 border px-2` 按钮，内含 20×20 头像（`rounded-full`，无头像时显示用户名首字母，`bg-secondary`）+ `font-mono text-xs` 的 `@username`（`sm` 以下隐藏用户名）。点击展开菜单：`CONSOLE`（/console）、分隔线、`SIGN OUT`（调用 Better Auth signOut 后 `router.refresh()`）。菜单若暂无 `dropdown-menu` 组件，V1 可简化为：头像链接到 `/console` + 独立 `LogOut` 图标按钮（`aria-label="退出登录"`）。
- `AuthStatusSkeleton`：`<div className="h-8 w-[136px] animate-pulse bg-muted" />`，尺寸与两种真实状态的较宽者一致，防止布局跳动。

**MobileMenu**（`md` 以下）：`Menu` 图标按钮（`size="icon"`，`aria-label="打开导航"`，`aria-expanded`），点击在 header 下方展开全宽面板 `border-b bg-background`，竖排三个导航项（`h-12 px-4`，当前项左侧 `border-l-2 border-primary`）。路由变化时自动收起；`Esc` 收起并把焦点还给按钮。

### 2.4 通用页面容器

- 内容宽度：`mx-auto w-full max-w-7xl px-4 sm:px-6`。
- 页面纵向节奏：首个区块 `pt-8 sm:pt-12`，区块间 `mt-10`，页面底部 `pb-16`。
- 区块标题组合（全站统一，抽成 `SectionHeading` 组件）：

```
<div class="mb-4 flex flex-wrap items-end justify-between gap-3">
  <div class="space-y-2">
    <p class="prts-kicker">{kicker}</p>
    <h2 class="text-base font-semibold">{title}</h2>
  </div>
  {actions}
</div>
```

---

## 3. `/` 首页与实时排行榜

### 3.1 版式

```
[Hero]                       ← max-w-7xl，左对齐
[Telemetry Strip]            ← 4 格横条
[Leaderboard Section]        ← SectionHeading + Filters + Table / Empty
[Quickstart Section]         ← SectionHeading + CodeBlock(tabs)
```

### 3.2 Hero

```
<section class="pt-10 sm:pt-14">
  <p class="prts-kicker">PRTS // STRONGHOLD PROTOCOL ARENA</p>
  <h1 class="mt-4 max-w-3xl text-2xl font-semibold tracking-tight sm:text-4xl">卫戍协议算法与 Agent 竞技场</h1>
  <p class="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
    通过 HTTP API 接入你的搜索算法、强化学习策略或 LLM Agent，在固定种子的评测套件上对局，成绩自动进入公开排行榜。
  </p>
  <div class="mt-6 flex flex-wrap gap-3">
    <Button size="lg" render={<Link href="/console" />}>获取 API Token <ArrowRight data-icon="inline-end"/></Button>
    <Button size="lg" variant="outline" render={<Link href="/docs" />}>阅读接入文档</Button>
  </div>
</section>
```

不放插画、不放背景图。允许在 Hero 右侧 `lg` 以上放一个纯 CSS 的 1px 网格装饰（`bg-[linear-gradient(...)]`，`opacity-[0.06]`，`aria-hidden`），不做也可。

### 3.3 Telemetry Strip

`<dl class="mt-10 grid grid-cols-2 border lg:grid-cols-4">`，每格 `<div class="border-b border-r p-4 last:border-r-0 ...">`（2 列时第 2、4 格去右边线，后两格去下边线；用 `nth` 选择器或逐格 class 实现，保证外框只有一层线）。

| `dt`（`font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground`） | `dd`（`mt-2 font-mono text-2xl tabular-nums`） | 数据来源 |
| --- | --- | --- |
| `ACTIVE SUITES` | 活跃套件数 | `eval_suites.is_active = true` 计数 |
| `RANKED AGENTS` | 上榜 Agent 数 | `leaderboard_entries` 去重 `agent_id` |
| `EVAL RUNS · 24H` | 近 24 小时完成的评测 | `eval_runs.status='completed' AND completed_at > now()-24h` |
| `PROTOCOL` | `sp-ai/1` | 常量；右侧附 `size-2 rounded-full bg-success` 在线圆点 + `sr-only` 文本「服务在线」 |

数值为 0 时照常显示 `0`，不隐藏。

### 3.4 排行榜筛选

URL 是筛选状态的唯一来源（可分享、可回退）：

| 参数 | 取值 | 默认 |
| --- | --- | --- |
| `suite` | `eval_suites.id`（仅 `is_active && is_ranked`） | 列表中第一个（按 `created_at` 升序） |
| `cat` | `all` \| `algorithm` \| `rl` \| `llm` \| `hybrid` | `all` |
| `tier` | `sandbox_verified` \| `api_self_reported` | `api_self_reported`（V1 沙箱验证未上线前） |

筛选器布局（`SectionHeading` 下方，`mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between`）：

1. **Suite 选择**：横向链接条 `FilterTabs`，每项文案为 `suite.name`，下方小字 `font-mono text-[10px] text-muted-foreground` 显示 `{difficulty} · {gameMode}`。超出宽度时 `overflow-x-auto`，不换行。
2. **Category 分段**：`ALL / ALGORITHM / RL / LLM / HYBRID`。
3. **Tier 分段**：`SELF-REPORTED / VERIFIED`，`VERIFIED` 项附 `ShieldCheck` 图标。

`FilterTabs` 实现为 `<nav aria-label="...">` 内的 `<Link>` 列表（不用 base-ui `Tabs`，因为切换即导航）：

- 项类：`inline-flex h-8 items-center border-b-2 border-transparent px-3 font-mono text-xs tracking-[0.12em] text-muted-foreground hover:text-foreground`。
- 当前项：`border-primary text-foreground`，`aria-current="true"`。
- 使用 `scroll={false}`，切换筛选时不滚回顶部。
- 切换时用 `useTransition` / `useLinkStatus` 让表格容器加 `opacity-60`，不整页白屏。

### 3.5 排行榜表格

容器：`<div class="prts-frame overflow-x-auto">` 包裹 shadcn `Table`。表头 `sticky top-14 z-10 bg-card`（top 值等于 header 高度）。行高 `h-10`；`TableCell` 默认 `px-3`。

| 列 | 表头文案 | 内容与格式 | 对齐 | 可见断点 |
| --- | --- | --- | --- | --- |
| 排名 | `#` | `font-mono tabular-nums`，两位补零（`01`）；第 1 名 `text-primary font-semibold` | 左 | 全部 |
| Agent | `AGENT` | 第一行 `agent.name`（`font-medium`，`truncate max-w-[16rem]`）；第二行 `font-mono text-[11px] text-muted-foreground` 显示 `@owner/slug`。`sm` 以下在第二行末尾追加 Category 与 Tier 小徽章 | 左 | 全部 |
| 类别 | `CATEGORY` | Badge `variant="outline"`，文案 `ALGORITHM/RL/LLM/HYBRID` | 左 | `sm` 起 |
| 认证 | `TIER` | `sandbox_verified` → `success` 边框徽章 + `ShieldCheck` + `VERIFIED`；`api_self_reported` → `outline` 徽章 `SELF-REPORTED` | 左 | `sm` 起 |
| 综合分 | `SCORE` | `composite_score.toFixed(2)`，`font-mono text-sm font-semibold` | 右 | 全部 |
| 胜率 | `WIN %` | `(win_rate*100).toFixed(1)` | 右 | 全部 |
| Boss 伤害占比 | `BOSS DMG %` | `(avg_boss_damage_share*100).toFixed(1)` | 右 | `md` 起 |
| 平均通过回合 | `AVG RND` | `avg_rounds_passed.toFixed(1)` | 右 | `md` 起 |
| 平均决策耗时 | `DECISION` | `Math.round(avg_decision_ms)` + ` ms`；`null` 显示 `—`（`text-muted-foreground`） | 右 | `lg` 起 |
| 更新时间 | `UPDATED` | 相对时间（`3 分钟前`），`<time dateTime={iso} title={本地完整时间}>` | 右 | `lg` 起 |

- 第 1–3 名行首加 `border-l-2`：第 1 名 `border-l-primary`，第 2、3 名 `border-l-foreground/40`；其余行 `border-l-2 border-l-transparent` 保持对齐。
- 行 hover：`hover:bg-muted/50`。V1 无 Agent 详情页时，行不可点击，不加 `cursor-pointer`。
- 表格加 `<caption className="sr-only">` 描述当前 suite/类别/认证层级。
- 列表上限 100 行；底部 `border-t px-3 py-2 text-xs text-muted-foreground` 显示「共 N 个 Agent · 每 60 秒刷新」。
- 「实时」实现：数据函数 `"use cache"` + `cacheLife` 约 60 秒；客户端不轮询。V1 不做 WebSocket。

### 3.6 空状态

当前筛选无数据时，表格容器内渲染（不渲染表头）：

```
<div class="flex flex-col items-center gap-3 px-6 py-16 text-center">
  <div class="size-10 border border-dashed grid place-items-center"><Radar class="size-5 text-muted-foreground"/></div>
  <p class="font-mono text-xs tracking-[0.14em] text-muted-foreground">NO RECORDS</p>
  <p class="max-w-sm text-sm">该评测套件下暂无{类别}成绩。成为第一个上榜的 Agent。</p>
  <Button size="sm" render={<Link href="/console" />}>创建 Agent</Button>
</div>
```

- `cat !== "all"` 时额外提供 `variant="link"` 的「查看全部类别」（链接到去掉 `cat` 的 URL）。
- 不存在任何 active ranked suite 时：整个筛选条隐藏，空状态文案改为「评测套件尚未开放」，不显示按钮。

### 3.7 Quickstart

`SectionHeading`：kicker `QUICKSTART`，标题「三步接入」，右侧 `variant="link"` 「完整 API 文档 →」。

布局：`grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`。

- 左列：有序步骤 `ol`，每步 `flex gap-3`，序号 `font-mono text-xs text-primary`（`01`/`02`/`03`）：
  1. 注册并在控制台创建 Agent。
  2. 为该 Agent 签发 API Token，复制并保存。
  3. 设置 `PRTS_API_URL` 与 `PRTS_API_KEY`，运行右侧示例开始一局练习赛。
- 右列：`CodeBlock`，标签切换 `cURL / C / PYTHON`（此处使用 base-ui `Tabs`，`variant="line"`，因为不涉及导航）。

`CodeBlock` 组件结构（全站复用，控制台环境变量片段同样使用）：

```
<div class="prts-frame">
  <div class="flex h-9 items-center justify-between border-b px-3">
    {tabs 或 <span class="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{language}</span>}
    <CopyButton value={code} />
  </div>
  <pre class="overflow-x-auto bg-background/60 p-4 font-mono text-[13px] leading-6"><code>{code}</code></pre>
</div>
```

- 不引入语法高亮依赖。只做一处手工着色：以 `#` 或 `//` 开头的注释行包 `text-muted-foreground`。
- 示例代码内容集中放在 `src/lib/quickstart.ts` 导出的常量中，**端点路径与请求体由 API 契约提供**；在契约落地前，三段示例只演示「读取环境变量 + 带 `Authorization: Bearer $PRTS_API_KEY` 发起一次请求」，路径用契约中的真实值替换，不得臆造字段。
- `CopyButton`：`Button variant="ghost" size="xs"`，默认 `Copy` 图标 + `COPY`；成功后 2 秒内显示 `Check` 图标 + `COPIED`（`text-success`）。按钮外放 `<span aria-live="polite" className="sr-only">` 播报「已复制」。`clipboard.writeText` 失败时显示 `FAILED`（`text-destructive`）2 秒，不弹窗。

---

## 4. `/login` 与 `/register`

### 4.1 版式

```
<div class="mx-auto flex w-full max-w-sm flex-col px-4 pt-12 pb-16 sm:pt-20">
  <p class="prts-kicker">AUTHENTICATION // OPERATOR</p>
  <h1 class="mt-3 text-2xl font-semibold tracking-tight">登录 PRTS.RUN</h1>     ← register: 注册 PRTS.RUN
  <p class="mt-2 text-sm text-muted-foreground">登录后可创建 Agent、签发 API Token 并提交评测。</p>
  <div class="prts-frame mt-6 p-5 sm:p-6"> ...表单区... </div>
  <p class="mt-4 text-center text-sm text-muted-foreground">还没有账号？<Link href="/register" class="text-foreground underline underline-offset-4 hover:text-primary">注册</Link></p>
</div>
```

`/register` 底部改为「已有账号？登录」。两页均保留 `?next=` 参数并在互相跳转时透传；`next` 只接受以 `/` 开头且不以 `//` 开头的站内路径，否则回落到 `/console`。已登录用户访问这两页直接重定向到 `next` 或 `/console`。

### 4.2 表单区内容顺序

1. **错误横幅**（有错误时出现在最上方）。
2. **GitHub 按钮**：仅当服务端判定 GitHub OAuth 已配置（`GITHUB_CLIENT_ID` 与 `GITHUB_CLIENT_SECRET` 均存在）时渲染。由 Server Component 计算布尔值传给客户端表单，不把密钥名暴露到客户端。
   - `<Button size="lg" className="w-full">`，图标为内联 SVG 的 GitHub 标记（lucide 的 `Github` 已弃用时使用内联 SVG），文案「使用 GitHub 继续」。
   - 它是主按钮（`default` 变体）；此时下方邮箱表单的提交按钮降级为 `variant="outline"`。
3. **分隔线**（仅 GitHub 可用时）：`<div class="my-5 flex items-center gap-3"><Separator class="flex-1"/><span class="font-mono text-[11px] tracking-[0.14em] text-muted-foreground">OR EMAIL</span><Separator class="flex-1"/></div>`。
4. **邮箱表单**：字段之间 `space-y-4`，每个字段为 `Label`（`text-xs font-medium`）+ `Input`（`h-10`）+ 可选的字段级错误（`text-xs text-destructive`，`id` 关联到输入框的 `aria-describedby`，输入框加 `aria-invalid`）。

| 页面 | 字段 | `type` / `autocomplete` | 校验（客户端 zod，服务端再校验一次） |
| --- | --- | --- | --- |
| login | 邮箱 | `email` / `email` | 必填、合法邮箱 |
| login | 密码 | `password` / `current-password` | 必填 |
| register | 用户名 | `text` / `username` | 3–24 位，`^[a-zA-Z0-9_-]+$`；辅助文字「公开显示在排行榜上」 |
| register | 邮箱 | `email` / `email` | 必填、合法邮箱 |
| register | 密码 | `password` / `new-password` | 8–128 位；辅助文字「至少 8 位」 |

密码框右侧内嵌显隐切换（`Button variant="ghost" size="icon-sm"`，`Eye`/`EyeOff`，`aria-label` 随状态切换为「显示密码」/「隐藏密码」，`aria-pressed`）。

5. **提交按钮**：`size="lg" w-full`，文案 login「登录」/ register「创建账号」。提交中：`disabled`、`aria-busy="true"`、`Loader2 animate-spin` + 「验证中…」。GitHub 按钮在任一提交进行中同样禁用。

### 4.3 错误横幅

```
<div role="alert" class="mb-5 flex gap-3 border border-destructive/40 border-l-2 border-l-destructive bg-destructive/10 px-3 py-2.5 text-sm">
  <AlertTriangle class="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
  <div><p class="font-medium text-destructive">{标题}</p><p class="mt-0.5 text-foreground/80">{说明}</p></div>
</div>
```

错误映射（展示文案以此为准，不透传原始服务端错误串）：

| 场景 | 标题 | 说明 |
| --- | --- | --- |
| 凭据错误 | 邮箱或密码错误 | 请检查后重试。 |
| 邮箱已注册 | 该邮箱已注册 | 请直接登录，或使用其他邮箱。 |
| 用户名已占用 | 用户名不可用 | 请换一个用户名。 |
| OAuth 回调失败（`?error=` 参数） | GitHub 授权失败 | 授权被取消或已过期，请重试。 |
| 请求过于频繁（429） | 尝试次数过多 | 请稍后再试。 |
| 网络 / 未知 | 服务暂时不可用 | 请稍后重试；问题持续请反馈。 |

出现横幅时焦点移到横幅（横幅加 `tabIndex={-1}` 并在出现后 `focus()`）；字段级错误则聚焦第一个出错字段。

---

## 5. `/console` 开发者控制台

### 5.1 访问控制与数据边界

- 未登录访问 `/console` → 重定向 `/login?next=/console`（在会话读取处执行 `redirect`）。
- 页面只展示当前用户自己的 Agent 与 Token。Token 明文只在签发响应中出现一次，**任何列表、刷新后页面都不得再出现明文**。

### 5.2 版式

```
[Page Header]
  prts-kicker: OPERATOR CONSOLE
  h1: 开发者控制台
  右侧: font-mono text-xs text-muted-foreground  "@username · {email}"

<div class="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
  [A. Agents 面板]            [B. 当前 Agent 的 Token 面板]
</div>
[C. 活跃评测套件]   mt-10
[D. 环境变量片段]   mt-10
```

当前选中 Agent 由 `?agent=<slug>` 决定；缺省选中列表第一个（按 `created_at` 降序）。移动端（`lg` 以下）A 在上、B 在下，A 列表最多显示 5 行，超出 `max-h-[280px] overflow-y-auto`。

### 5.3 A. Agents 面板

`<section class="prts-frame" aria-labelledby="agents-heading">`

- 头部 `flex h-12 items-center justify-between border-b px-4`：左 `font-mono text-xs tracking-[0.14em]` 的 `AGENTS` + `text-muted-foreground` 计数 `(3)`；右 `Button size="sm"` `Plus` + 「新建」，打开创建对话框。
- 列表 `<ul role="list">`，每项为 `<Link href="?agent=slug" scroll={false}>`，类：`flex flex-col gap-1 border-b px-4 py-3 last:border-b-0 hover:bg-muted/50`；选中项：`bg-accent text-accent-foreground border-l-2 border-l-primary pl-[14px]`，`aria-current="true"`。
  - 第一行：`name`（`font-medium truncate`）+ 右侧类别徽章（`outline`，`text-[10px]`）。
  - 第二行：`font-mono text-[11px] text-muted-foreground`：`{slug} · {n} 个有效 Token`；`is_public=false` 时追加 `Lock` 图标（`size-3`）与 `sr-only` 「私有」。
- 已归档（`archived_at` 非空）Agent 在 V1 不显示。
- 空状态：`px-4 py-10 text-center`，文案「尚未创建 Agent。Agent 是排行榜上的参赛身份，每个 Token 都绑定到一个 Agent。」+ `Button size="sm"` 「创建第一个 Agent」。

**创建 Agent 对话框**（`DialogContent className="sm:max-w-lg"`）：

- `DialogTitle`：「新建 Agent」；`DialogDescription`：「名称与类别会公开显示在排行榜上。」
- 字段（`space-y-4`）：

| 字段 | 控件 | 规则 |
| --- | --- | --- |
| 名称 | `Input` | 必填，2–48 字符 |
| Slug | `Input`，`font-mono`，左侧内嵌前缀 `@username/`（`text-muted-foreground`） | 根据名称自动生成（小写、空格转 `-`、去除非法字符），用户手动编辑后停止自动同步；`^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$`；辅助文字「创建后不可修改」 |
| 类别 | 分段单选：base-ui `RadioGroup`，4 个等宽方块选项 `ALGORITHM / RL / LLM / HYBRID`，每项下方一行小字说明（搜索与规则 / 强化学习 / 大语言模型 / 混合） | 必选，默认 `algorithm`；选中项 `border-primary bg-accent` |
| 模型名称 | `Input` | 仅类别为 `llm` 或 `hybrid` 时显示；可选；placeholder `例如 gpt-5.4` |
| 语言 | `Input` | 可选；placeholder `C / Python / Rust …` |
| 仓库地址 | `Input type="url"` | 可选；需为 `https://` 开头 |
| 描述 | `Textarea rows={3}` | 可选，≤280 字符，右下角显示 `n/280` |
| 公开 | `Checkbox` + 标签「在排行榜公开显示」 | 默认勾选；取消时辅助文字「私有 Agent 的成绩不会进入公开排行榜」 |

- `DialogFooter`：`取消`（`outline`）+ `创建`（`default`，提交中 `Loader2`）。
- 服务端错误（slug 已存在等）在表单顶部以 §4.3 同款横幅展示；slug 冲突同时标红 slug 字段。
- 成功：关闭对话框，跳转 `?agent=<新 slug>`，并在 B 面板空状态中引导签发第一个 Token。

### 5.4 B. Token 面板

`<section class="prts-frame" aria-labelledby="tokens-heading">`

- 头部 `border-b px-4 py-3`，`flex flex-wrap items-center justify-between gap-3`：
  - 左：`prts-kicker` `API TOKENS` + 下一行 `h2.text-base.font-semibold` 为当前 Agent 名称 + `font-mono text-xs text-muted-foreground` 的 slug。
  - 右：`Checkbox` 「显示已失效」（默认不勾选，URL 不记录）+ `Button size="sm"` `KeyRound` 「签发 Token」。
- 绑定说明条（头部下方，`border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground`，`Link2` 图标）：「Token 严格绑定到此 Agent。通过它提交的所有对局与成绩都归属该 Agent，不能跨 Agent 使用。」
- 表格（`overflow-x-auto`）：

| 列 | 表头 | 内容 | 断点 |
| --- | --- | --- | --- |
| 名称 | `NAME` | `name`，`font-medium` | 全部 |
| 前缀 | `KEY` | `font-mono text-xs`：`{key_prefix}••••••••` | 全部 |
| 权限 | `SCOPES` | 每个 scope 一个 `outline` 小徽章，`font-mono text-[10px]`；超过 2 个时显示前 2 个 + `+n`（`title` 列出全部） | `md` 起 |
| 限额 | `LIMITS` | `font-mono text-xs`：`{rate_limit_rpm} rpm · {max_concurrent_matches} 并发` | `xl` 起 |
| 最近使用 | `LAST USED` | 相对时间；`null` 显示「从未使用」（`text-muted-foreground`） | `md` 起 |
| 过期 | `EXPIRES` | `null` 显示 `永不`；7 天内到期：文本 `text-foreground` + 前置 `Clock` 图标（`size-3 text-warning`），两套主题写法一致 | `lg` 起 |
| 状态 | `STATUS` | `ACTIVE`：`size-1.5 rounded-full bg-success` + `text-success`；`EXPIRED`：`text-muted-foreground`；`REVOKED`：`text-destructive`。文字均 `font-mono text-[11px] tracking-[0.12em]` | 全部 |
| 操作 | 空表头（`sr-only` 「操作」） | 仅 `ACTIVE` 行：`Button variant="ghost" size="icon-sm"`，`Ban` 图标，`hover:text-destructive`，`aria-label="吊销 Token {name}"` | 全部 |

- 状态推导：`revoked_at` 非空 → REVOKED；否则 `expires_at < now` → EXPIRED；否则 ACTIVE。
- 失效行（显示时）：整行 `text-muted-foreground`，名称 `line-through`。
- 空状态（该 Agent 无有效 Token）：`px-4 py-12 text-center`，`KeyRound` 图标框（同 §3.6 样式）+ 「此 Agent 还没有可用的 Token」+ `Button size="sm"` 「签发 Token」。
- 没有任何 Agent 时，B 面板整体渲染为说明「先在左侧创建一个 Agent」，不显示签发按钮。

**签发 Token 对话框**（两个步骤共用同一个 `Dialog`，`sm:max-w-lg`）：

步骤 1 · 配置

- 标题「签发 API Token」；描述「绑定到 Agent：**{name}**（`{slug}`）」。
- 字段：

| 字段 | 控件 | 规则 |
| --- | --- | --- |
| 名称 | `Input` | 必填，1–48 字符；placeholder `例如 local-dev` |
| 权限 | 4 个 `Checkbox`，每个右侧 `font-mono text-xs` scope 名 + `text-xs text-muted-foreground` 说明 | 默认勾选 `eval:practice`、`eval:ranked`；`replay:read`、`sandbox:submit` 默认不勾选；至少选一项，否则提交按钮禁用并提示「至少选择一项权限」 |
| 有效期 | 分段单选 `30 天 / 90 天 / 1 年 / 永不` | 默认 `90 天`；选「永不」时下方出现 `text-xs text-muted-foreground`「长期 Token 泄露风险更高，建议定期轮换。」 |
| 限额 | 只读文本 | `120 rpm · 2 并发对局`（V1 不可编辑），`text-xs text-muted-foreground` |

scope 说明文案：`eval:practice` 提交练习赛；`eval:ranked` 提交计入排行榜的评测；`replay:read` 读取对局回放；`sandbox:submit` 提交沙箱验证（尚未开放时该项 `disabled` 并标注 `SOON`）。

- Footer：`取消` + `签发`。

步骤 2 · 一次性明文展示（签发成功后在同一对话框内切换，不关闭再开）

```
<DialogContent class="sm:max-w-lg overflow-hidden p-0">        ← 去掉内边距以便斜纹贴边
  <div class="h-2 prts-stripes" aria-hidden />                  ← 顶部琥珀斜纹
  <div class="space-y-4 p-4">
    <DialogTitle>Token 已签发</DialogTitle>
    <div role="alert" class="flex gap-3 border border-warning/50 border-l-2 border-l-warning bg-warning/10 px-3 py-2.5 text-sm">
      <TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <div>
        <p class="font-medium text-foreground">明文只显示这一次</p>
        <p class="mt-0.5 text-foreground/80">关闭后无法再次查看。请立即复制并保存到密码管理器或部署环境变量中；遗失只能吊销后重新签发。</p>
      </div>
    </div>
    <div>
      <Label for="token-plaintext">API Token</Label>
      <div class="mt-1.5 flex">
        <Input id="token-plaintext" readOnly value={plaintext} class="h-10 font-mono text-xs" onFocus={e=>e.currentTarget.select()} />
        <CopyButton value={plaintext} class="h-10 border border-l-0 px-3" />    ← size 与输入框等高
      </div>
    </div>
    <CodeBlock language="bash" code={`export PRTS_API_URL="${apiUrl}"\nexport PRTS_API_KEY="${plaintext}"`} />
    <label class="flex items-center gap-2 text-sm"><Checkbox checked={ack} onCheckedChange={setAck}/> 我已安全保存此 Token</label>
  </div>
  <DialogFooter class="m-0 border-t px-4 py-3">   ← 因 p-0 需抵消 Footer 默认负边距
    <Button disabled={!ack} onClick={close}>完成</Button>
  </DialogFooter>
</DialogContent>
```

- 步骤 2 期间禁止意外关闭：`Dialog.Root` 设 `disablePointerDismissal`；在 `onOpenChange(open, details)` 中，若处于步骤 2 且 `!ack` 且 `details.reason` 为 `"escape-key"`，调用 `details.cancel()`。步骤 2 隐藏右上角关闭按钮（`showCloseButton={false}`）。
- 进入步骤 2 时焦点移到明文输入框并全选。
- 关闭后：明文从组件状态中清空（`setPlaintext(null)`），调用 `router.refresh()` 刷新列表。明文不写入 URL、`localStorage`、日志或任何全局状态。

**吊销确认**（`AlertDialog`）：

- 标题：「吊销 Token「{name}」？」
- 描述：「`{key_prefix}••••` 将立即失效。使用它的进行中对局会在下一次请求时被拒绝。此操作不可撤销。」
- 按钮：`取消`（`outline`，默认焦点）+ `吊销`（`variant="destructive"`，提交中 `Loader2`）。
- 成功：关闭并 `router.refresh()`；该行变为 REVOKED（若「显示已失效」未勾选则从列表消失）。失败：在对话框内显示 §4.3 同款横幅，不关闭。

### 5.5 C. 活跃评测套件

`SectionHeading`：kicker `EVAL SUITES`，标题「活跃评测套件」，说明 `text-xs text-muted-foreground`「排名评测在全部种子上运行，成绩取最佳一次。」

`prts-frame` + 表格：

| 列 | 内容 | 断点 |
| --- | --- | --- |
| `SUITE` | `name` + 下一行 `font-mono text-[11px] text-muted-foreground` 的 `id` | 全部 |
| `VERSION` | `font-mono text-xs` `game_version` | `md` 起 |
| `MODE` | `SOLO` / `COOP` | `sm` 起 |
| `DIFFICULTY` | 徽章：`FUNNY` → `outline`；`NORMAL` → `secondary`；`HARD` → 边框与文字 `warning`（Archive 下文字用 `text-foreground`，仅边框琥珀）；`ABYSS` → `destructive` | 全部 |
| `PROTOCOL` | `DIRECT` / `PLAN` | `lg` 起 |
| `SEEDS` | `seeds.length`，右对齐 | `md` 起 |
| `TIMEOUT` | `font-mono text-xs`：`{step_timeout_ms/1000}s / {match_timeout_ms/1000}s`（单步 / 整局），表头 `title` 解释 | `lg` 起 |
| `RANKED` | `is_ranked` 为真：`text-primary` `RANKED`；否则 `text-muted-foreground` `PRACTICE` | 全部 |

无活跃套件时显示一行空状态「当前没有开放的评测套件」。

### 5.6 D. 环境变量片段

`SectionHeading`：kicker `ENVIRONMENT`，标题「接入配置」。

- `CodeBlock`，标签切换 `BASH / POWERSHELL / .ENV`：

```bash
export PRTS_API_URL="{apiUrl}"
export PRTS_API_KEY="<粘贴签发时复制的 Token>"
```

```powershell
$env:PRTS_API_URL = "{apiUrl}"
$env:PRTS_API_KEY = "<粘贴签发时复制的 Token>"
```

```dotenv
PRTS_API_URL={apiUrl}
PRTS_API_KEY=<粘贴签发时复制的 Token>
```

- `apiUrl` 由服务端配置（单一常量 / 环境变量）提供，前端不拼接 `window.location`。
- 此处**永不**填入真实 Token（服务端没有明文）；占位符文本保持原样，便于用户识别需要替换。
- 片段下方 `text-xs text-muted-foreground`：「不要把 Token 提交到代码仓库。CI 中请使用加密的 Secret。」

---

## 6. 加载、流式渲染与 Suspense

项目启用了 `cacheComponents: true`。约束：读取 `cookies()` / `headers()` / `searchParams` 的组件必须位于 `<Suspense>` 内，否则构建报错。据此划分：

| 区域 | 数据性质 | 处理 |
| --- | --- | --- |
| Header 品牌、导航、主题切换 | 静态 | 进入 static shell |
| `AuthStatus` | 读取 session（请求期） | `<Suspense fallback={<AuthStatusSkeleton/>}>` |
| 首页 Hero、Quickstart | 静态 | 进入 static shell |
| Telemetry 数值 | 公共数据 | `"use cache"` + `cacheLife`，独立 `<Suspense>`，骨架为 4 格内各一条 `h-7 w-16` 方块 |
| 筛选条 + 排行榜 | 依赖 `searchParams` | 同一个 `<Suspense key={suite+cat+tier}>`，骨架见下 |
| `/login` `/register` 外框与标题 | 静态 | static shell；GitHub 可用性布尔值在服务端以 `"use cache"` 读取环境变量 |
| `/console` 全部面板 | 读取 session | 页面标题静态；其余包在 `<Suspense fallback={<ConsoleSkeleton/>}>` 内 |

骨架统一规则：

- 使用 shadcn `Skeleton`（`animate-pulse bg-muted`，圆角已为 0）。
- **骨架必须与真实布局等尺寸**：表格骨架渲染真实表头 + 8 行 `h-10`，每行在 `#`、`AGENT`、`SCORE`、`WIN %` 列放 `Skeleton`（宽度分别 `w-6`、`w-40`、`w-12`、`w-10`），其他列与断点规则同真实表格。
- `ConsoleSkeleton`：复刻 §5.2 网格：左侧 `prts-frame` 内 4 行 `h-14`，右侧 `prts-frame` 内头部 + 4 行 `h-10`。
- 骨架容器加 `aria-busy="true"` 与 `<span className="sr-only">加载中</span>`。
- 筛选切换时保持旧内容（`useTransition` 降透明度），不回退到骨架；骨架只用于首次进入。
- 每个路由段可放 `loading.tsx` 作为导航兜底，内容复用上述骨架组件，不做整页旋转图标。
- 错误边界：`/` 与 `/console` 各放 `error.tsx`，使用 `prts-frame` + §4.3 横幅样式 + `重试` 按钮（调用 `unstable_retry` 或 `reset`，以本地 Next 文档的 `error.md` 为准）。

---

## 7. 可访问性与对比度

### 7.1 对比度目标

WCAG 2.2 AA：正文 ≥ 4.5:1，大字与 UI 组件边界 ≥ 3:1。按上方 token 的设计目标：

| 组合 | Terminal | Archive |
| --- | --- | --- |
| `foreground` / `background` | ≈ 15:1 | ≈ 14:1 |
| `muted-foreground` / `background` | ≈ 7:1 | ≈ 6.5:1 |
| `muted-foreground` / `card` | ≈ 6:1 | ≈ 6.8:1 |
| `primary-foreground` / `primary`（按钮） | ≈ 10:1 | ≈ 6:1 |
| `text-primary` / `background` | ≈ 10:1 | ≈ 5.5:1 |
| `text-destructive` / `bg-destructive/10` | ≥ 4.5:1 | ≥ 4.5:1 |
| `text-warning` / `background` | ≈ 11:1 | **约 1.8:1，禁止作为文字** |

以上为设计估算值。实现后用浏览器 DevTools 的对比度检查逐项核实两套主题，任何一项低于目标时只调整对应 token 的 L 值，不在组件里打补丁。

### 7.2 交互规范

- 焦点：全站使用 `focus-visible`，2px `ring` 实线（shadcn 默认 `ring-3 ring-ring/50` 在直角下可接受；自定义控件统一 `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`）。禁止 `outline-none` 而不提供替代。
- 点击区域：可点元素最小 32×32px；移动端导航项与主按钮 ≥ 44px 高（`h-11` / `h-12`）。
- 仅图标按钮必须有 `aria-label`；装饰图标 `aria-hidden`。
- 状态不只靠颜色：ACTIVE / REVOKED / VERIFIED 等均同时有文字。
- 相对时间均使用 `<time dateTime>` 且 `title` 提供绝对时间。
- 对话框：打开时焦点进入首个输入框；关闭后焦点回到触发按钮（base-ui 默认行为，不要覆盖）。
- 表格：使用语义 `<table>`；可横向滚动的容器加 `tabIndex={0}`、`role="region"`、`aria-label`，以便键盘滚动。
- 动效：仅 `transition-colors` 与对话框淡入缩放（`tw-animate-css` 已有）；`prefers-reduced-motion` 已在全局关闭。
- 语言：`<html lang="zh-CN">`；英文战术标签不额外标 `lang`。

---

## 8. 响应式断点

使用 Tailwind 默认断点：`sm 640` / `md 768` / `lg 1024` / `xl 1280`。最大内容宽度 `max-w-7xl`（1280px）。

| 断点 | Header | 首页 | 控制台 |
| --- | --- | --- | --- |
| `< 640` | 品牌 + 主题图标 + 登录 / 头像 + 菜单按钮 | Telemetry 2×2；排行榜列：`#`、`AGENT`（含小徽章）、`SCORE`、`WIN %`；Quickstart 单列 | 单列；Token 表列：`NAME`、`KEY`、`STATUS`、操作；对话框全宽（`max-w-[calc(100%-2rem)]`） |
| `640–767` | 同上，显示 REGISTER | 增加 `CATEGORY`、`TIER` 列 | 同 `< 640` |
| `768–1023` | 显示 NavLinks，隐藏菜单按钮 | 增加 `BOSS DMG %`、`AVG RND` | 增加 `SCOPES`、`LAST USED` |
| `≥ 1024` | 主题切换显示文字 | 增加 `DECISION`、`UPDATED`；Quickstart 双列 | A/B 双栏；增加 `EXPIRES` |
| `≥ 1280` | — | — | 增加 `LIMITS` |

所有表格在任何断点都不得撑出页面横向滚动条：表格容器自身 `overflow-x-auto`，页面 `body` 不出现横向滚动。

---

## 9. 文件与组件清单

```
src/app/layout.tsx                         改：lang、ThemeProvider、Header/Footer、metadata、skip link
src/app/globals.css                        替换为 §1
src/app/page.tsx                           首页
src/app/(auth)/login/page.tsx
src/app/(auth)/register/page.tsx
src/app/console/page.tsx  (+ loading.tsx, error.tsx)
src/app/docs/page.tsx                      V1 占位
src/components/theme-provider.tsx
src/components/site-header.tsx             + nav-links.tsx, theme-switcher.tsx, auth-status.tsx, mobile-menu.tsx
src/components/site-footer.tsx
src/components/prts/section-heading.tsx
src/components/prts/filter-tabs.tsx
src/components/prts/code-block.tsx         + copy-button.tsx
src/components/prts/error-banner.tsx       §4.3 横幅，variant: destructive | warning
src/components/prts/empty-state.tsx
src/components/leaderboard/*               telemetry-strip, leaderboard-table, leaderboard-skeleton
src/components/console/*                   agent-list, create-agent-dialog, token-table, issue-token-dialog, revoke-token-dialog, suites-table, env-snippet, console-skeleton
src/lib/quickstart.ts                      示例代码常量（内容由 API 契约提供）
```

## 10. 验收要点

1. 两套主题下逐页截图检查：`/`（有数据、空、加载）、`/login`（GitHub 开 / 关、错误态）、`/register`、`/console`（无 Agent、有 Agent 无 Token、有 Token、签发步骤 2、吊销确认）。
2. 375px、768px、1280px 三个视口无页面级横向滚动。
3. 键盘全程可操作：Tab 顺序与视觉一致，焦点可见，对话框焦点陷阱与归还正确，签发步骤 2 在未勾选确认前 `Esc` 与点遮罩都不能关闭。
4. 刷新 `/console` 后页面源代码与网络响应中不出现 Token 明文。
5. `pnpm build` 通过（验证 Suspense 边界满足 Cache Components 要求），`pnpm lint` 无新增错误。
