# PRTS.RUN V2 视觉与动效规格：卫戍协议化改造

> 状态：可直接实施。适用分支 `feat/arknights-ui-overhaul`。
> 范围：仅 UI / CSS / 组件 / 页面布局。不改 `src/app/api/**`、`src/db/**`、`src/lib/**`（`src/lib/utils.ts` 除外，且仅在需要时新增纯 UI 工具函数）。
> 前置文档：`docs/design/prts-terminal-ui-spec.md`（V1）。V1 的信息架构、数据边界、Suspense 结构、文案全部保留；V2 只替换视觉层与动效层。

---

## 0. 结论

V1 失败的根因是：**它借用了明日方舟的“名词”（PRTS、斜纹、L 角），却没有借用卫戍协议的“画面语法”**。真正让人一眼认出卫戍协议的是这几样东西：

1. **协议薄荷绿 `#4ED8AF` + 警示黄 `#F5D000` + 信号青 `#22BBFF` + 敌方红**，四种颜色各管一件事；
2. **带颗粒的暗色工业底**（噪点、扫描线、网格、远景山脊、雷达扫掠）；
3. **斜俯视的格子沙盘**：黄黑警示边的地块、青色虚线路径、红色线框立方体（敌方出怪点）、蓝色线框立方体（保护点）；
4. **HUD 构件**：胶囊顶栏、七段数码倒计时、六边形费用徽章、罗马数字阶位、♜ 城堡生命值图标、盟约档位环；
5. **双语标签**：中文主标题下方配小号宽字距英文（`ALLIANCE LOBBY`、`AWAITING DOCTOR`、`COUNTDOWN`）；
6. **短促、机械、带方向的动效**：面板开合、单次扫光、虚线流动、切角展开、2.3 秒的“协议启动”序列。

V2 用原创 CSS / SVG / Canvas 2D 把这 6 点全部落地，零官方美术资源，零新增 npm 依赖。

> [!IMPORTANT]
> **色彩决策（偏离任务简报，需知会）**：简报要求以黄 / 青 / 红为主。实际研究表明卫戍协议的标志色是**薄荷绿**（同人复刻项目逐帧取色：`--mint-500: #4ed8af`，标题页、就绪按钮、盟约点亮、倒计时全部是薄荷绿；黄色用于费用 / 金币 / 警示边，青色用于路径线，红色用于敌方）。如果只用黄 / 青 / 红，结果会更像“明日方舟官网”，而不像“卫戍协议”。因此 V2 把 `--primary` 设为薄荷绿，黄 / 青 / 红按 §3.1 分工保留。若产品方坚持黄色作为主色，只需对调 `--primary` 与 `--hazard` 的映射（§3.1 已给出备选值），其余规格不变。

---

## 1. 参考研究摘要

### 1.1 研究来源

| 来源 | 实际查看内容 | 关键发现 |
|---|---|---|
| `sganggs/Stronghold-Protocol`（卫戍协议网页同人复刻，按官方录像逐帧测量） | `docs/img/prep.jpg`、`combat.jpg`、`band-draft.jpg`、`room.jpg`、`final-assault.jpg`、`facing-wheel.jpg`、`asset-download-*.png`、`theme-guide/*.jpg`；`public/css/theme.css`、`components.css`、`screens/title.css`、`protocol-boot.css`、`bond.css` | 色板、字体链、括号角、噪点 / 扫描线、六边形徽章、七段数码、雷达扫掠、协议启动时间轴、盟约档位 Ⅰ–Ⅲ 竖条 |
| `YunYouJun/ak-ui` | `src/js/effects.mjs`、`dashboard-depth.mjs`、`site/particles.mjs`、`scss/_tokens.scss`、`_variables.scss`、`_ak-fx.scss`、`_ak-screen.scss`、`_ak-dashboard.scss`、`design-qa.md` | 方舟蓝 `#2bf`、黄 `#ffd802`；鼠标景深 `maxX 130 / maxY 70`、`transition 440ms cubic-bezier(.22,1,.36,1)`；入场 `650ms cubic-bezier(.16,1,.3,1)`；斜向快门 `skewX(-16deg)` + `600ms cubic-bezier(.7,0,.3,1)`；尘埃 `ak-dashboard-dust` |
| `MooncellWiki/prts-design` | `packages/tokens/src/base/color.json5`、`motion.json5`、`typography.json5`；`packages/css/src/decor/*.css` | 官网 / 游戏取色（`#22bbff` 游戏内选中、`#18d1ff` 官网主色、`#ffd800` 游戏黄、`#313131` 标准按钮、`#1d1f20` 官网面板）；半调网点、警示斜纹、角标三角、拉丁水印 `opacity .05`；缓动 `cubic-bezier(.2,.8,.2,1)`、时长 80 / 150 / 250 / 400ms；字体链 Novecento → Bender → Oswald / Chakra Petch |
| Web 检索（PRTS Wiki / NGA / 巴哈姆特摘要） | 卫戍协议：盟约 / 规程的玩法结构 | 休整期（准备）↔ 作战期两阶段；商店（调度中心）刷新 / 冻结 / 升级；盟约 3 / 6 人档位激活；整体基调为“终端仿真绿” |

### 1.2 真实截图拆解（逐图要点）

- **`prep.jpg` / `combat.jpg`（局内 HUD）**：顶部居中胶囊条 `[🔍] 回合 [4] (休息一下) ♜23 [🔍▶▶]`，四角有括号；右上角巨大七段数码 `86` + 竖向分段条 + `COUNTDOWN` 微标签；地块为深灰金属板，**边缘一圈黄黑警示斜纹**；路径边界是**青色虚线**；敌方出怪点是**红色线框立方体 + ⚠**，保护点是**蓝色线框立方体**；部署格是**橙色圆环 + 图标**；左上角盟约圆盘行，每个圆盘上方有 `2/3` 小计数；底部商店卡片带**六边形金色费用**和**罗马数字阶位** `Ⅱ`；“准备就绪”按钮是薄荷绿描边方框 + `Space` 键帽。
- **`band-draft.jpg`（策略选择）**：标题 `2/2 选择策略`，其中 `2` 是薄荷绿大号宽体数字，上方 `STRATEGY // BAND CHECK` 微标签；选中卡片是薄荷绿 1px 描边；详情面板四角薄荷绿括号；主按钮“确认选择”为**薄荷绿实心，右端带斜线排线区**，四角括号外扩；当前决策者用**金色描边**高亮。
- **`room.jpg`（同盟大厅）**：座位卡头部 `P1 SEAT 01`，左侧是 3px 竖条，颜色随状态变化（金 = 创建者，薄荷 = 已就绪）；卡片底部有一条细斜纹带；空座位是**雷达扫掠圆 + “等待博士加入 / AWAITING DOCTOR”**；房间密钥使用独立字格 `Y M R P`，字格底部有薄荷下划线。
- **`final-assault.jpg`（阶段横幅）**：全宽暗色带，上下红色细线；中文大字“最终攻势”，上方是 `FINAL ASSAULT` 宽字距微标签，下方是副标题；两侧 `❯❯❯❯ / ❮❮❮❮` 箭头依次点亮流动。
- **`asset-download-title.png`（标题页）**：左侧薄荷雷达扇形扫掠；中央是方括号框住的**点阵城堡徽记**；`STRONGHOLD PROTOCOL`（超宽字距）+ `ALLIANCE`（薄荷）；巨型中文标题“卫戍协议：盟约”中“盟约”为薄荷色并带外发光；右侧 `TARGET POINT` 橙色靶环；散布的 `+` 准星；底部薄荷描线山脊；整屏带噪点。
- **`asset-download-complete.png`（弹窗）**：顶边是 4px 薄荷斜纹条，四角括号，主按钮右端带排线。
- **`unite.jpg`（联防阶段横幅）**：主题色带 + 大号 `❯❯❯` 斜切箭头 + 等高线纹理 + `+` 准星。

### 1.3 动效原型（来自源码，V2 直接借鉴参数）

| 原型 | 源 | 参数 |
|---|---|---|
| 雷达扫掠 | `title.css .title-bg__sweep` | `conic-gradient(from 0deg, transparent 0 78%, rgba(23,249,183,.28) 100%)`，`6s linear infinite`，亮边在前、拖尾在后 |
| 底部辉光呼吸 | `title.css glow-breathe` | `7s ease-in-out infinite`，`50% { opacity: .78 }` |
| 靶点脉冲 | `title.css target-pulse` | `3.2s ease-in-out infinite` |
| 面板扫光 | `components.css pb-sweep / rd-sweep` | `left: -30% → 120%`，`opacity 1 → 0`，只扫一次 |
| 弹窗入场 | `components.css modal-in` | `translateY(.14rem) scale(.985) → none` |
| 箭头流动 | `components.css chev-flow` | `0% .15 → 25% 1 → 55% .15`，逐个错峰 |
| 七段闪烁 | `components.css seg-flicker` | `45% .45 / 50% 1 / 53% .6 / 56% 1` |
| 按钮忙碌 | `components.css btn-busy` | 光条 `translateX(-100% → 250%)` |
| 协议启动 | `protocol-boot.css` | 0–1.2s 主体从碎块中构建；1.2–1.9s 青绿冲洗（`screen` 混合）；线条 `stroke-dashoffset` 300ms，每根错峰 60ms；节点 150ms 弹出；总时长 ≥ 2.3s |
| 鼠标景深 | `ak-ui dashboard-depth.mjs` | 每层 `data-depth`，`x = -nx * 130 * depth`，`y = -ny * 70 * depth`，`transition 440ms cubic-bezier(.22,1,.36,1)` |
| 入场 | `ak-ui effects.mjs createEntrance` | `distance 24px`，`650ms`，`cubic-bezier(.16,1,.3,1)`，`fill: backwards` |
| 数字滚动 | `ak-ui createCountUp` | `1000ms`，`1-(1-p)^3` |
| 斜向快门 | `ak-ui _ak-screen.scss` | `skewX(-16deg)`，`translate -140% → 260%`，`600ms cubic-bezier(.7,0,.3,1)` |

---

## 2. V1 问题诊断

逐条对照真实参考与 V1 源码：

1. **主色是通用“科技蓝”**。`globals.css` 中 `.dark --primary: oklch(0.82 0.13 212)` 是泛 SaaS 青蓝色，既不是卫戍协议的薄荷绿，也不是方舟的警示黄。黄色只藏在 `--warning` 里，全站几乎不出现。结果：第一眼读不出 IP。
2. **背景是纯平色**。`body { @apply bg-background }`，没有噪点、扫描线、网格、水印、远景、粒子。而卫戍协议的每一屏都是“带颗粒的暗色工业底 + 远景”（`theme.css .fx-noise / .fx-scan`、`.app-bg` 多层渐变）。
3. **形状语言是“方角 shadcn”，不是“切角战术板”**。`--radius: 0` 只是把圆角归零；`.prts-frame` 只有两个 10px L 角；没有 45° 切角、六边形、罗马数字阶位、排线区、斜纹带等卫戍协议构件。`button.tsx` / `dialog.tsx` / `card.tsx` 仍是 shadcn 原样结构（ring、shadow-2xl、zoom-in-95）。
4. **字体气质偏 Vercel**。Geist Sans / Mono 偏开发者工具风；缺少宽字距拉丁展示字（Novecento / Bender 一系）与重磅中文标题之间的对比。所有标签都是 11px 灰色 mono，读起来像后台管理系统。
5. **首屏没有卫戍协议意象**。Hero 只有一行 kicker、标题、段落和两个按钮。对照标题页（雷达、点阵城堡、宽字距 `STRONGHOLD PROTOCOL`、发光强调词、山脊、TARGET POINT），V1 的首屏完全可以替换成任何 OJ 平台。
6. **几乎没有动效**。只有 `transition-colors`，没有入场、扫光、脉冲、数字滚动、虚线流动。卫戍协议的每个面板都有开合 / 扫光 / 擦除（`pb-open / pb-sweep / pb-wipe`、`rd-open / rd-sweep`），开局还有 2.3s 的启动序列。
7. **HUD 化不足**。`TelemetryStrip` 是普通 4 格 `<dl>`；卫戍协议 HUD 使用胶囊顶栏、七段数码、六边形徽章、♜ 图标、分段条。
8. **排行榜缺少名次仪式感**。只有第 1 名带 2px 左边框；没有金色名次牌、没有扫描光带、没有分值条，Verified 徽章也只是普通 outline badge。
9. **缺少双语标签**。卫戍协议几乎每个中文标题下都配英文微标签；V1 要么全英文 mono（`LEADERBOARD`），要么全中文，两者没有形成层级。
10. **Header 斜纹实际不可见**。`h-px prts-stripes ... opacity-40`：1px 高的斜纹在任何屏幕上都只是一条模糊的线。
11. **空状态平庸**。虚线框加图标；卫戍协议的空位是“雷达扫掠 + 等待博士加入 / AWAITING DOCTOR”。
12. **Archive（浅色）模式只是“浅灰后台”**。没有档案纸 / 混凝土质感，也没有黄黑警示带，品牌感为零。

---

## 3. 视觉系统

### 3.1 色彩 Token

所有颜色写在 `globals.css`；新增语义色通过 `@theme inline` 暴露成 Tailwind 工具类（`bg-hazard`、`text-signal` 等）。对比度均已用 WCAG 公式计算。

#### Terminal（暗色，默认，`.dark`）

| Token | 值 | 角色 | 对比度 |
|---|---|---|---|
| `--background` | `#0C0F0E` | 炭黑底（带极轻绿偏） | — |
| `--surface-1` / `--card` | `#141816` | 面板 | — |
| `--surface-2` / `--popover` / `--secondary` / `--muted` | `#1E2421` | 浮层、次级面 | — |
| `--surface-3` | `#252C29` | 悬停、地块 | — |
| `--surface-ink` | `#080B0A` | 凹陷区（代码块、输入框） | — |
| `--border`（`--line-1`） | `#2F3A35` | 常规描边 | — |
| `--line-2` | `#3E4B45` | 强描边、未点亮段 | — |
| `--line-3` | `#58675F` | 刻度、准星 | — |
| `--foreground`（`--text-hi`） | `#F2F2F2` | 主文本 | 17.2 : 1 |
| `--text-md` | `#C3CBC7` | 正文次级 | 10.8 : 1 |
| `--muted-foreground`（`--text-lo`） | `#8A948F` | 标签、说明 | 5.7 : 1（`#141816` 上） |
| `--text-dim` | `#5D6863` | **仅装饰**（水印、未点亮刻度），禁止承载信息 | — |
| `--primary`（`--mint`） | `#4ED8AF` | **协议色**：主 CTA、当前态、在线、焦点环、选中 | 10.0 : 1 |
| `--mint-hi` | `#59F4CA` | 悬停 / 辉光 | — |
| `--mint-glow` | `#17F9B7` | 只用于 `box-shadow` / `text-shadow` / 七段数码 | — |
| `--mint-deep` | `#145443` | 薄荷底色块 | — |
| `--primary-foreground` | `#06110D` | 薄荷实心上的文字 | 10.8 : 1 |
| `--hazard` | `#F5D000` | **警示黄**：结构警示带、第 1 名、费用 / 金色徽章、注意 | 12.9 : 1 |
| `--hazard-hi` | `#FFE600` | 黄色悬停、辉光 | — |
| `--hazard-foreground` | `#1D1F20` | 黄底上的文字 | 11.9 : 1 |
| `--signal` | `#22BBFF` | **PRTS 信号青**：路径线、超链接、信息提示、保护点 | 8.2 : 1 |
| `--signal-foreground` | `#04121A` | 青底上的文字 | 8.7 : 1 |
| `--alert` / `--destructive` | `#FF3B4E` | **告警红**：敌方、错误、危险操作（填充、图形） | 5.1 : 1 |
| `--alert-text` | `#FF5A6A` | 红色文字（小字号） | 5.9 : 1 |
| `--risk` | `#F6A329` | 难度 / 风险标签（对应“险境模拟”的橙色） | 8.7 : 1 |
| `--success` | 同 `--primary` | 不再单独设绿色，避免与薄荷混淆 | — |
| `--warning` | 同 `--hazard` | — | — |
| `--ring` | `#59F4CA` | 焦点环 | — |
| `--chart-1..5` | mint / hazard / signal / `#B58AFF` / alert | — | — |

#### Archive（浅色，`:root`）

| Token | 值 | 角色 | 对比度 |
|---|---|---|---|
| `--background` | `#ECEDE8` | 混凝土档案纸 | — |
| `--card` | `#F7F7F4` | 面板（参考游戏内浅面板 `#F5F5F5`） | — |
| `--secondary` / `--muted` | `#E2E3DE` | — | — |
| `--border` | `#17191B` 透明度 16% | — | — |
| `--line-2` | `#17191B` 透明度 28% | — | — |
| `--foreground` | `#17191B` | 墨色 | 15.0 : 1 |
| `--muted-foreground` | `#4E5551` | — | 7.1 : 1 |
| `--primary` | `#0A7A5C` | 薄荷墨（文字 / 描边 / 焦点） | 4.95 : 1 |
| `--primary-foreground` | `#FFFFFF` | 薄荷墨实心上的文字 | 5.3 : 1 |
| `--mint` | `#4ED8AF` | 仅大面积填充（主按钮可选“亮薄荷 + 墨字”，10.8 : 1） | — |
| `--hazard` | `#F5D000` | 只做填充，**绝不做文字色** | — |
| `--hazard-foreground` | `#17191B` | — | 12.7 : 1 |
| `--hazard-text` | `#7A5E00` | 需要黄色系文字时使用 | 5.7 : 1 |
| `--signal` | `#0075A9` | 链接、路径 | 4.75 : 1 |
| `--alert` | `#C41E35` | — | 5.5 : 1 |
| `--risk` | `#B45309` | — | ≥ 4.5 : 1（实施时复核） |

**分工铁律**

- 一屏之内，薄荷绿负责“可操作 / 当前 / 在线”，黄色负责“结构警示 / 荣誉 / 资源”，青色负责“路径 / 信息 / 链接”，红色负责“敌方 / 错误”。**不要用黄色做主按钮，也不要用薄荷绿做警示。**
- 面积比例约为：中性灰阶 ≥ 85%；薄荷 ≤ 8%；黄 ≤ 4%（警示带、第 1 名）；青 ≤ 2%；红只出现在状态需要时。
- 发光（`--mint-glow` 的 `text-shadow` / `box-shadow`）每屏最多 2 处：Hero 强调词和主 CTA 悬停。

> 备选（黄色主色方案）：`--primary: #F5D000; --primary-foreground: #1D1F20;`，薄荷改为 `--live: #4ED8AF`，只用于在线指示和沙盘部署点。不推荐。

### 3.2 字体

| 角色 | 字体 | 加载方式 | 用途 |
|---|---|---|---|
| 拉丁展示 / HUD 标签 / 大号 HUD 数字 | **Oxanium** 500 / 600 / 700 / 800 | `next/font/google`（与现有 `Geist` 相同 API，不新增 npm 依赖），`variable: "--font-display"`，`subsets: ["latin"]` | kicker、导航、按钮拉丁字、`STRONGHOLD PROTOCOL`、遥测大数字、水印 |
| 中文标题 | 系统重磅黑体栈：`"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif`，字重 800 / 900 | 不加载网络字体（体积优先） | h1 / h2 / 阶段横幅 |
| 正文 | Geist Sans → 上述中文栈 | 保留 | 段落、表单 |
| 表格数值 / 代码 | Geist Mono，`tabular-nums` | 保留 | 排行榜数值列、Token、代码块（对齐优先） |

> Oxanium 正是同人复刻项目在 Bender / Novecento（商业字体，不可分发）之后的回退字体（`theme.css --font-num / --font-display`）。如果 Worker 环境中 `next/font/google` 无法获取 Oxanium，退回 `Chakra_Petch`；两者都不可用时，用 Geist 加 `letter-spacing` 兜底，不得引入本地字体文件。

**字号与字距**

| 类 | 规格 |
|---|---|
| `.prts-display`（拉丁大字） | Oxanium 600，`text-transform: uppercase`，`letter-spacing: .32em`，字号 `clamp(.8rem, 1.4vw, 1.05rem)` |
| `.prts-micro`（双语副标签） | Oxanium 600，10–11px，`letter-spacing: .2em`，大写，色 `--text-lo` |
| `.prts-kicker`（升级） | Oxanium 600，11px，`.2em`；前缀为 3×12px 薄荷竖条（替代 V1 的 6px 方块，对应座位卡竖条） |
| `.prts-num` | Oxanium 700，`font-variant-numeric: tabular-nums`，`letter-spacing: .02em` |
| h1（Hero） | 中文栈 900，`clamp(2.5rem, 6vw, 4.75rem)`，`line-height: 1.02`，`letter-spacing: .02em` |
| h1（内页） | 中文栈 800，`clamp(1.75rem, 3vw, 2.25rem)` |
| 双语组合 | 中文标题 + 下方 `.prts-micro` 英文；或 `.prts-micro` 英文在上、中文在下（阶段横幅用后者） |

### 3.3 几何与材质构件

全部写入 `globals.css @layer components`。**原则：切角只画在 `::before` 背景层，元素本体不加 `clip-path`**，保证 `focus-visible` outline、tooltip 和子元素溢出不被裁切。

#### A. 切角面板 `.prts-panel`（替代并兼容 `.prts-frame`）

```css
:root { --cut: 12px; --cut-sm: 8px; --cut-xs: 4px; }

.prts-panel,
.prts-frame {                      /* 保留旧类名作为别名，存量用法自动升级 */
  position: relative;
  isolation: isolate;
  color: var(--card-foreground);
  --_c: var(--cut);
  --_line: var(--border);
  --_bg: var(--card);
}
.prts-panel::before,
.prts-frame::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  /* 右上 + 左下双切角 */
  clip-path: polygon(0 0, calc(100% - var(--_c)) 0, 100% var(--_c), 100% 100%, var(--_c) 100%, 0 calc(100% - var(--_c)));
  background:
    /* 两条斜边描边（clip 会吃掉 box-shadow 的斜边） */
    linear-gradient(225deg, transparent calc(50% - .75px), var(--_line) calc(50% - .75px) calc(50% + .75px), transparent calc(50% + .75px)) 100% 0 / var(--_c) var(--_c) no-repeat,
    linear-gradient(225deg, transparent calc(50% - .75px), var(--_line) calc(50% - .75px) calc(50% + .75px), transparent calc(50% + .75px)) 0 100% / var(--_c) var(--_c) no-repeat,
    /* 极轻扫描线质感 */
    repeating-linear-gradient(0deg, rgb(255 255 255 / .016) 0 1px, transparent 1px 3px),
    var(--_bg);
  box-shadow: inset 0 0 0 1px var(--_line);
}
.prts-panel::after,
.prts-frame::after {               /* 左上 / 右下 L 角，薄荷，各 10px */
  content: "";
  position: absolute;
  inset: -1px;
  pointer-events: none;
  background:
    linear-gradient(var(--_acc, var(--primary)) 0 0) 0 0 / 10px 2px no-repeat,
    linear-gradient(var(--_acc, var(--primary)) 0 0) 0 0 / 2px 10px no-repeat,
    linear-gradient(var(--_acc, var(--primary)) 0 0) 100% 100% / 10px 2px no-repeat,
    linear-gradient(var(--_acc, var(--primary)) 0 0) 100% 100% / 2px 10px no-repeat;
}
.dark .prts-panel, .dark .prts-frame { --_bg: color-mix(in oklab, var(--card) 92%, transparent); } /* 让背景层透出一点 */
```

- 由于 `::after` 已经被 L 角占用，面板内部的扫光 / 斜纹装饰一律用子元素 `<span class="prts-sweep" aria-hidden>` 实现。
- `overflow-x-auto` 的表格容器（排行榜）可以直接使用 `.prts-panel`，因为切角在伪元素上，不影响滚动。
- 变体：`.prts-panel--hazard`（`--_acc: var(--hazard)`），`.prts-panel--alert`，`.prts-panel--flat`（无 L 角，`::after { display:none }`），`.prts-panel--cut-sm`（`--_c: var(--cut-sm)`）。

#### B. 四角括号 `.prts-brackets`（来自 `theme.css .brackets`）

`::after` 用 8 段 `linear-gradient` 绘制 4 个 L 角，参数 `--bk-c`（颜色）、`--bk-l: 14px`（臂长）、`--bk-w: 2px`（线宽）。默认 `opacity: 0`；`:hover` / `:focus-visible` / `[aria-current]` / `[data-active]` 时 `opacity: 1`，并通过 `inset` 从 `-6px` 收到 `-1px`，`150ms var(--ease-snap)`。用于：导航项、选中的 Agent 卡、主 CTA 外框、输入框聚焦态、弹窗。

#### C. 警示斜纹

```css
.prts-hazard-tape {                /* 黄黑工程警示带 */
  background: repeating-linear-gradient(-45deg, var(--hazard) 0 8px, #1D1F20 8px 16px);
}
.prts-hazard-edge {                /* 面板或地块左缘 6px 警示边 */
  position: relative;
}
.prts-hazard-edge > .prts-hazard-strip { position:absolute; inset:0 auto 0 0; width:6px; background: repeating-linear-gradient(-45deg, var(--hazard) 0 5px, #1D1F20 5px 10px); }
.prts-hatch {                      /* 按钮右端排线区（“准备就绪”） */
  background: repeating-linear-gradient(-55deg, rgb(0 0 0 / .18) 0 2px, transparent 2px 6px);
}
.prts-stripes { /* V1 保留，改为 6px 高度起步 */ }
```

**使用限额**：警示带每页 ≤ 2 处，只用于 Header 左段、Docs 施工横幅、危险弹窗顶边、第 1 名牌边缘。禁止整块大面积铺设。

#### D. 半调网点 `.prts-halftone`

```css
.prts-halftone { position: relative; isolation: isolate; }
.prts-halftone::before {
  content:""; position:absolute; inset:0; z-index:-1; pointer-events:none;
  background-image: radial-gradient(var(--_ht, color-mix(in oklab, var(--primary) 35%, transparent)) 1.1px, transparent 1.3px);
  background-size: 6px 6px;
  mask-image: linear-gradient(90deg, transparent 20%, #000 100%);
}
```
用于：阶段横幅右侧、TelemetryStrip 每格右上角、Hero 面板一角、第 1 名行尾。

#### E. 六边形徽章 `.prts-hex`（费用 / 阶位 / Verified）

```css
.prts-hex {
  --hex-c: var(--hazard); --hex-bg: #15130B; --hex-fg: var(--hazard);
  display:inline-grid; place-items:center; height:22px; min-width:30px; padding:0 8px; isolation:isolate;
  background: var(--hex-c);
  clip-path: polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%);
  font: 700 12px/1 var(--font-display);
  color: var(--hex-fg);
  position: relative;
}
.prts-hex::before { content:""; position:absolute; inset:1.5px; z-index:-1; background: var(--hex-bg); clip-path: inherit; }
.prts-hex--mint { --hex-c: var(--primary); --hex-bg: var(--mint-deep); --hex-fg: var(--mint-hi); }
.prts-hex--signal { --hex-c: var(--signal); --hex-bg: #0A2230; --hex-fg: var(--signal); }
```
（外层填充色形成 1.5px 描边，`::before` 是内底；文字可读性由 `--hex-fg` 与 `--hex-bg` 的对比保证。浅色模式同样使用深色内底。）

#### F. 罗马数字阶位牌 `.prts-tier`

18×18 白底墨字方块（暗色模式为 `#F2F2F2` 底、`#0C0F0E` 字），Oxanium 700 11px，内容为 `Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ`。用于排行榜名次 4–10 的前缀、评测套件难度、Quickstart 步骤。

#### G. 分段条 `.prts-segbar`

```css
.prts-segbar { --segs: 10; --v: .5; height: 4px; position: relative; background: var(--line-2); }
.prts-segbar::before { content:""; position:absolute; inset:0; width: calc(var(--v) * 100%); background: var(--_fill, var(--primary)); transition: width 650ms var(--ease-out-expo); }
.prts-segbar::after  { content:""; position:absolute; inset:0;
  background: repeating-linear-gradient(90deg, transparent 0 calc(100% / var(--segs) - 2px), var(--background) calc(100% / var(--segs) - 2px) calc(100% / var(--segs))); }
```
用于：排行榜 SCORE 列下方的分值条、遥测格底部、盟约档位横向版本。

#### H. 准星与刻度

- `.prts-cross`：14×14px 的 `+`，1px `--line-3`，用两段 `linear-gradient` 绘制。在背景层和 Hero 角落散布 4–6 个。
- `.prts-ruler`：横向刻度尺，`repeating-linear-gradient(90deg, var(--line-3) 0 1px, transparent 1px 8px)`，高 6px；每 5 格一条长刻度（叠加第二层 `0 1px, transparent 1px 40px`，高 10px）。用于 Hero 底边、阶段横幅上下沿。

#### I. 水印 `.prts-watermark`

```css
.prts-watermark {
  position:absolute; pointer-events:none; user-select:none; white-space:nowrap;
  font: 800 clamp(5rem, 15vw, 16rem)/.8 var(--font-display);
  letter-spacing: -.02em; text-transform: uppercase;
  color: transparent;
  -webkit-text-stroke: 1px color-mix(in oklab, var(--foreground) 6%, transparent);
}
```
每个页面一个词：`/` → `STRONGHOLD PROTOCOL`，`/console` → `OPERATOR`，`/docs` → `REGULATION`，`/login`、`/register` → `ALLIANCE`。另外在左边缘放一个竖排 `PRTS`（`writing-mode: vertical-rl`，`font-size: 7rem`，同样描边）。

#### J. 噪点 + 扫描线

```css
--noise-url: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .8  0 0 0 0 .9  0 0 0 0 .85  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='.5'/></svg>");
```
暗色模式：噪点 `opacity .07`、`mix-blend-mode: overlay`，扫描线 `rgba(255,255,255,.018) 0 1px, transparent 1px 3px`。浅色模式：噪点 `opacity .05`、`multiply`，不加扫描线。

### 3.4 卫戍协议专属意象清单（全部原创绘制）

| 意象 | 实现 | 出现位置 |
|---|---|---|
| **点阵城堡徽记**（Rook Mark） | SVG，9×11 圆点矩阵，由位掩码生成（§5.3）；圆点半径自上而下由 1.6 递减到 1.1，亮度由 `--text-hi` 渐变到 `--text-dim`；中心 1 点为薄荷色“核心”；外框为左右方括号 | Hero、登录页、Header Logo（缩小版 5×6）、Favicon 不改 |
| **♜ 生命值图标** | lucide `Castle` 或自绘 12px SVG | 遥测、HUD 胶囊、排行榜 AGENT 数 |
| **格子沙盘** | SVG + CSS 3D 倾斜（§4.3） | Hero 右侧 |
| **黄黑警示边地块** | SVG `pattern` 斜纹描边 | 沙盘高台格 |
| **青色虚线路径** | `stroke-dasharray: 10 6` 流动 | 沙盘、Quickstart 步骤连线 |
| **红 / 蓝线框立方体** | SVG 等轴立方体线框 + ⚠ 三角 | 沙盘出怪点 / 保护点 |
| **部署点脉冲** | 菱形 + 扩散环 | 沙盘 |
| **盟约档位环**（Bond Ring） | SVG 分段圆环（6 段）+ 顶部 Ⅰ–Ⅲ 竖条（3×12px，间距 2px，来自 `bond.css`） | Hero HUD、控制台 Agent 卡（展示 Token 数 / 3）、空状态 |
| **七段数码** | SVG 每位 7 个多边形（§5.4），斜切 `skewX(-8deg)`，未点亮段 `opacity .08`，`--mint-glow` 加 `drop-shadow` | Hero HUD 倒计时、UTC 时钟、控制台指标 |
| **胶囊 HUD 顶栏** | `回合 [04] ‖ (作战阶段) ‖ ♜ 23`，四角括号 | Hero 沙盘顶部 |
| **雷达扫掠** | CSS `conic-gradient` 旋转 | 背景（首页 / 登录）、空状态 |
| **TARGET POINT 靶环** | CSS 多层 `radial-gradient` + 标签 | 登录页背景右上 |
| **山脊线** | SVG `polyline` 两层，薄荷 1px 描线 + 下方渐变填充 | 登录页底部、Footer 上沿（低调版） |
| **阶段横幅** | 全宽色带 + `❯❯❯❯` 箭头流动 | 首页排行榜分区标题 |

---

## 4. 动效系统

### 4.1 Motion Token

```css
:root {
  --ease-snap: cubic-bezier(.2, .8, .2, 1);       /* 默认：卫戍协议 / prts-design */
  --ease-out-expo: cubic-bezier(.16, 1, .3, 1);   /* 入场：ak-ui createEntrance */
  --ease-sharp: cubic-bezier(.4, 0, .2, 1);       /* 机械切换 */
  --ease-shutter: cubic-bezier(.7, 0, .3, 1);     /* 快门 / 扫光 */
  --ease-depth: cubic-bezier(.22, 1, .36, 1);     /* 鼠标景深 */
  --dur-instant: 80ms; --dur-fast: 150ms; --dur-base: 250ms; --dur-slow: 400ms; --dur-enter: 650ms;
}
```

**规则**

- 交互反馈 ≤ 150ms；状态切换 250ms；入场 520–650ms；装饰循环 ≥ 3s。
- 只对 `transform` / `opacity` / `clip-path` / `background-position` / `stroke-dashoffset` 做动画；**禁止动画 `width / height / top / left / box-shadow 大半径 / filter: blur`**（`.prts-segbar` 的宽度过渡只在数据更新时发生一次，例外）。
- 入场动画使用 `animation-fill-mode: backwards`，结束后不残留 `clip-path` / `transform`。
- **内容可见性绝不依赖 JS**：SSR 输出的内容必须在无 JS 时可见；入场全部由 CSS 实现。
- 错峰：`style={{ "--i": index }}`，`animation-delay: calc(min(var(--i), 12) * 50ms)`。

### 4.2 全局环境背景层 `PrtsBackdrop`

新文件：`src/components/fx/prts-backdrop.tsx`（`"use client"`），在 `layout.tsx` 的 `<ThemeProvider>` 内、`<SiteHeader />` 之前挂载。

#### 图层结构（自下而上，均 `position: fixed; inset: 0; pointer-events: none; z-index: -1`；`body` 设 `isolation: isolate`）

| 层 | 实现 | 暗色参数 | 浅色参数 | 景深 `depth` |
|---|---|---|---|---|
| L0 基底 | CSS | `radial-gradient(120% 80% at 50% -10%, #16201C 0%, #0C0F0E 60%)` + 底部 `radial-gradient(60% 40% at 50% 110%, rgb(23 249 183 / .08), transparent 70%)`，后者 `glow-breathe 7s` | `radial-gradient(120% 80% at 50% -10%, #F4F5F1, #ECEDE8 60%)` | 0 |
| L1 网格 | CSS | 48px 细网格 `rgb(78 216 175 / .035)` + 240px 主网格 `.06`；`mask-image: radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 85%)` | 墨色 `.05 / .08` | .15 |
| L2 水印 | DOM 文本 | §3.3 I，位于右下 `right:-2vw; bottom:4vh` | 同上，描边改为墨色 6% | .3 |
| L3 雷达（仅 `home` / `auth`） | CSS | 直径 `min(42vw, 560px)`，位于 `left: 8%; top: 46%`；同心环 `repeating-radial-gradient(circle, transparent 0 69px, rgb(78 216 175 / .14) 69px 70px)` + 十字线；扫掠层见 §1.3，`6s linear infinite`；`opacity .55` | 关闭 | .2 |
| L4 粒子 | Canvas 2D | 见下 | 关闭 | .5 |
| L5 噪点 + 扫描线 | CSS | §3.3 J | 仅噪点 | 0 |
| L6 暗角 | CSS | `radial-gradient(ellipse at center, transparent 55%, rgb(0 0 0 / .45))` | `rgb(23 25 27 / .06)` | 0 |

`variant` 由 `usePathname()` 决定：`/` → `home`；`/login`、`/register` → `auth`（额外显示 TARGET POINT 靶环与底部山脊线 SVG）；其他 → `default`（无雷达）。

#### 粒子 Canvas 规格（“数据尘埃”，不是圆形光斑）

| 参数 | 值 |
|---|---|
| 形状 | 方形像素 1×1 / 2×2（70% / 30%）；另有 5 个 `+` 准星（7px，1px 线） |
| 数量 | `clamp(24, floor(w*h / 22000), 72)` |
| 颜色 | `--primary` RGB；alpha 随机 `.12–.42`；准星 alpha `.22`，颜色 `--line-3` |
| 运动 | 整体漂移向量 `(-6, -4) px/s`，每颗粒子速度 × `0.5–1.4`；附加 `sin(t*0.6 + seed) * 4px` 横向摆动；越界环绕 |
| 闪烁 | 每颗 `alpha *= .75 + .25*sin(t*1.3 + seed)` |
| 数据信标 | 平均每 3s 随机一颗粒子亮到 `.9`，并向左拖出 24px 渐隐尾迹，持续 400ms |
| 帧率 | 目标 30fps（`rAF` 累积 ≥ 33ms 才绘制一帧）；漂移速度低，30fps 足够，耗电减半 |
| DPR | `min(devicePixelRatio, 1.5)` |
| 尺寸 | `ResizeObserver` 监听 `documentElement`，150ms 防抖 |
| 暂停 | `document.visibilityState === "hidden"` 时停止 rAF |
| 预算 | 单帧脚本 ≤ 1ms（中端笔记本）；Performance 面板验收 |

**启用条件（全部满足才运行 Canvas）**：暗色主题；`matchMedia("(min-width: 768px) and (pointer: fine)")`；未设置 `prefers-reduced-motion: reduce`；`navigator.connection?.saveData !== true`；`html[data-motion] !== "off"`。不满足时 Canvas 不挂载（不是“画一帧静态”），其余 CSS 层保留。

#### 鼠标景深（借鉴 `dashboard-depth.mjs`）

- 单个 `pointermove` 监听挂在 `window` 上，`rAF` 节流，计算 `nx, ny ∈ [-1, 1]`，写入 `.prts-backdrop` 根元素的 `--px`、`--py`（**不要写到 `documentElement`**，避免整页样式重算）。
- 每层：`translate: calc(var(--px) * -14px * var(--depth)) calc(var(--py) * -8px * var(--depth)); transition: translate 440ms var(--ease-depth);`
- Canvas 层的景深在绘制时以 `ctx.translate` 实现（内部 lerp 系数 `.08`）。
- 触屏 / 减少动效 / `data-motion="off"` 时不挂监听，`--px`、`--py` 保持 0。

#### 用户动效开关（WCAG 2.2.2）

背景和 Hero 循环属于“自动播放、超过 5s 的动画”，必须提供暂停机制：

- `ThemeSwitcher` 旁新增 `MotionToggle`（图标按钮，`aria-pressed`，标签“动效：开 / 关”），写入 `localStorage["prts-motion"]`，并设置 `<html data-motion="off">`。
- 首屏防闪：沿用 next-themes 的方式，在 `<head>` 注入 3 行内联脚本读取 `prts-motion`（与 `ThemeProvider` 同处 `layout.tsx`）。
- CSS：`html[data-motion="off"] .prts-loop { animation: none !important; }`，所有装饰循环都必须挂上 `.prts-loop`。

### 4.3 首页 Hero 沙盘 `TacticalBoardHero`

新文件：`src/components/fx/tactical-board-hero.tsx`（`"use client"`，仅用于 IntersectionObserver 和景深；绘制全部使用 SVG + CSS，不用 Canvas）。根元素 `aria-hidden="true"`，`role="presentation"`。

#### 构图（桌面端 `aspect-ratio: 4 / 3`，最大宽 680px）

```
┌──────────────────────────────────────────────┐
│  [🔍]  回合 [04] ‖ ( ⚔ 作战阶段 ) ‖ ♜ 23     ▓86▓ │ ← HUD 胶囊（HTML，平面）+ 七段倒计时
│                                    COUNTDOWN │
│        ╱──────── 3D 倾斜沙盘 ────────╲        │
│       ╱ ▣ ▣ ▣ ▣ ▣ ▣ ▣ [红立方]        ╲       │
│      ╱  ▣ ▨ ▨ ▣ ▣ ▣ ▣ ┊               ╲      │
│     ╱   ▣ ┄┄┄┄┄┄┄┄┄┄┄┄┘ ◆ ◆            ╲     │
│    ╱    ▣ ┊ ▣ ▣ ▣ ▣ ▣ ▣                 ╲    │
│   ╱ [蓝立方]┘ ◆ ▣ ▣ ▣ ▣ ▣                ╲   │
│  ◎ 盟约档位 ▮▮▯  03/06     SIM PREVIEW // NOT LIVE │
└──────────────────────────────────────────────┘
```

#### 沙盘 SVG（`viewBox="0 0 640 400"`，8 列 × 5 行，格 64px，间距 8px，原点 `(36, 20)`）

- **倾斜**：包裹 `div` 设置 `transform: perspective(1400px) rotateX(calc(50deg + var(--py) * 3deg)) rotateZ(calc(-10deg + var(--px) * 4deg)); transform-origin: 50% 60%; transition: transform 440ms var(--ease-depth);`
- **地块类型**（行 r、列 c，从 0 开始）：
  - 普通地面：`fill: var(--surface-3)`，`stroke: var(--line-2)` 1px。
  - 高台（可部署远程）：第 1 行 c=1、2，第 3 行 c=3–7。填充 `--surface-2`，并叠加 4px 宽的黄黑斜纹描边。实现方式是 `<pattern id="hz" width="8" height="8" patternTransform="rotate(45)"><rect width="4" height="8" fill="var(--hazard)"/></pattern>`，用 `stroke="url(#hz)" stroke-width="4"`，`opacity .85`。
  - 路径格：`fill: color-mix(in oklab, var(--surface-3) 70%, var(--signal) 6%)`。
  - 障碍：c=4、r=1 一格，画 `X` 形木箱线（`--line-3`）。
- **路径**（格中心连线）：`(7,0) → (7,2) → (1,2) → (1,4) → (0,4)`。
  - 青色虚线：`stroke: var(--signal); stroke-width: 2; stroke-dasharray: 10 6;`，动画 `prts-dash-flow 1.2s linear infinite`（`stroke-dashoffset: 0 → -32`），方向从出怪点流向保护点。
  - 路径外侧再画一条 6px 宽的 `--signal` 线，`opacity .12`（光晕，不用 `filter`）。
- **出怪点**（7,0）：红色等轴线框立方体，边长 44px，`stroke: var(--alert)` 1.5px，内部放 ⚠ 三角；`prts-pulse-opacity 1.6s ease-in-out infinite`（`.55 ↔ 1`）。
- **保护点**（0,4）：同尺寸，`stroke: var(--signal)`；每 4s 从中心扩散一圈青色圆环（`r 0 → 90`，`opacity .5 → 0`，`ease-out`）。
- **部署点**：(2,1)、(5,3)、(6,3)、(3,4)，每处为薄荷菱形（14px，`fill: var(--primary)`）+ 一个扩散环 `prts-ping 2.4s var(--ease-snap) infinite`，`animation-delay: calc(var(--i) * .6s)`；上方悬浮罗马数字阶位牌 `Ⅱ / Ⅰ / Ⅰ / Ⅲ`（SVG `rect` + `text`）。
- **敌方单位**：2 个 10×10 红色方块，沿路径移动。使用 CSS `offset-path: path("M …")`（与路径同一字符串）+ `offset-distance: 0% → 100%`，`9s linear infinite`，第二个延迟 4.5s；到达终点时 `opacity` 在最后 6% 降为 0。
- **扫描波**：一条横跨沙盘的薄荷渐变带（高 40px，`linear-gradient(transparent, rgb(78 216 175 / .22), transparent)`），`translateY(-60px → 460px)`，`5s var(--ease-shutter) infinite`，每次扫完停 2s（keyframes 0–70% 移动，70–100% 停在末端且 `opacity: 0`）。

#### HUD 叠层（HTML，绝对定位在沙盘容器上，不参与 3D 倾斜）

- **顶部胶囊**：`.prts-hud-pill`，高 36px，`--surface-ink` 底、1px `--line-2` 边，四角薄荷括号。内容依次为：`回合` + 白底墨字数字框 `04`；分隔；薄荷描边胶囊 `⚔ 作战阶段`（每 8s 与 `☕ 休整期` 切换，切换时文字 `clip-path` 从左擦入 250ms）；分隔；`♜` + `23`（`.prts-num`，薄荷色）。
- **七段倒计时**（右上）：两位数，从 30 递减到 0 后循环（与阶段切换同步：每 30s 切换一次阶段，倒计时同步重置）；每秒跳变时整体播放一次 `seg-flicker`；数字下方是 `COUNTDOWN` 微标签；右侧为 5 段竖向分段条，按剩余比例点亮。
- **盟约档位环**（左下）：`BondRing` 组件，6 段；循环 0 → 6 逐段点亮，每段间隔 120ms，点满后停 2s 再全部熄灭重来；点亮到第 3 段和第 6 段时，顶部 Ⅰ / Ⅱ 竖条依次点亮，同时环外闪一圈 `--mint-glow` 光（`opacity .6 → 0`，400ms）；旁边文字为 `盟约档位` + `.prts-micro` `COVENANT 03/06`。
- **免责标签**（右下）：`.prts-micro` `SIM PREVIEW // NOT LIVE DATA`，`--text-dim` 加 `opacity .9`。数字是装饰，必须明示不是实时数据。

#### 启动序列（挂载时播放一次，总时长 2.4s；对应 `protocol-boot.css`）

| 时间 | 事件 | 实现 |
|---|---|---|
| 0–300ms | 网格线绘制 | 每条格线 `stroke-dasharray: 1; pathLength=1`，`stroke-dashoffset 1 → 0`，按行错峰 30ms |
| 300–900ms | 地块弹出 | 每格 `scale(.6) → 1`、`opacity 0 → 1`，`delay = 300 + (r + c) * 25ms`，`250ms var(--ease-snap)` |
| 900–1300ms | 路径描出 | 虚线路径先用一条实线 `dashoffset` 描出，400ms，然后切换为流动虚线 |
| 1300ms | 立方体出现 | 先播放 `prts-tear`（`steps(1)` 三帧横向偏移 `-4px / 3px / 0`，160ms），再淡入 |
| 1500ms | 部署点脉冲开始 | — |
| 1700ms | HUD 胶囊下落 | `translateY(-8px) → 0`、`opacity 0 → 1`，250ms |
| 1900–2400ms | 薄荷冲洗 | 覆盖层 `mix-blend-mode: screen`，`radial-gradient(ellipse at 50% 45%, rgb(150 255 225 / .35), transparent 70%)`，`opacity 0 → .5 → 0` |

实现：根元素 `data-boot="1"` 时各子元素带入场动画；循环动画在 `animation-delay` 超过 2.4s 后开始。不需要 sessionStorage，每次挂载都播放（首页本来就是落地页）。

#### 降级

| 条件 | 行为 |
|---|---|
| 离开视口（IntersectionObserver，`threshold: 0`） | 根元素 `data-paused` → `[data-paused] * { animation-play-state: paused !important; }` |
| `prefers-reduced-motion` / `data-motion="off"` | 跳过启动序列，直接显示终态；不播放循环；敌方单位停在路径 35% 和 70% 处；倒计时固定显示 `30`；盟约环固定为 3/6 |
| 宽度 < 640px | 沙盘缩为 6 列 × 4 行（隐藏 c ≥ 6 的格子，路径改为 `(5,0)→(5,2)→(1,2)→(1,3)→(0,3)`）；`rotateX(42deg) rotateZ(-6deg)`；不做景深；HUD 胶囊只保留“回合”和“♜”；容器 `max-height: 260px` |
| 宽度 < 360px | 不渲染沙盘，改为 `RookMark` + `BondRing` 的静态组合 |
| 不支持 `offset-path` | 敌方单位隐藏（`@supports not (offset-path: path("M0 0"))`） |

### 4.4 组件级微动效

#### 主按钮（`Button variant="default"`）

```css
.prts-btn { position:relative; isolation:isolate; overflow:hidden; border-radius:0; font-family: var(--font-display), var(--font-sans); letter-spacing:.12em; }
.prts-btn--primary { color: var(--primary-foreground); }
.prts-btn--primary::before {
  content:""; position:absolute; inset:0; z-index:-2;
  background:
    repeating-linear-gradient(-55deg, rgb(0 0 0 / .18) 0 2px, transparent 2px 6px) right / 28px 100% no-repeat,
    var(--primary);
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%);
  transition: background-color var(--dur-fast) var(--ease-snap);
}
.prts-btn--primary::after {          /* 斜向扫光 */
  content:""; position:absolute; inset:0; z-index:-1;
  background: linear-gradient(105deg, transparent 35%, rgb(255 255 255 / .55) 50%, transparent 65%);
  translate: -120% 0;
}
.prts-btn--primary:hover::before { background-color: var(--mint-hi); }
.prts-btn--primary:hover::after  { animation: prts-sweep 650ms var(--ease-shutter); }
.dark .prts-btn--primary:hover   { filter: drop-shadow(0 0 10px rgb(23 249 183 / .35)); } /* 每屏仅此一处辉光之一 */
.prts-btn:active { translate: 0 1px; }
@keyframes prts-sweep { to { translate: 120% 0; } }
```

- `size="lg"` 的主 CTA 外层再包一个 `.prts-brackets`（悬停时四角括号从 `-6px` 收到 `-3px`）。
- 尾部图标（`ArrowRight`）统一替换为 `»` 双箭头（`ChevronsRight`），悬停时 `translate: 3px 0`。
- 忙碌态（`aria-busy="true"`）：`::after` 改为循环光条 `prts-busy 1.1s linear infinite`（`translate -100% → 250%`），文字保持不变。

#### 描边按钮（`variant="outline"`）：反色填充

```css
.prts-btn--outline { color: var(--foreground); box-shadow: inset 0 0 0 1px var(--line-2); }
.prts-btn--outline::before {
  content:""; position:absolute; inset:0; z-index:-1; background: var(--foreground);
  clip-path: inset(0 100% 0 0);
  transition: clip-path var(--dur-base) var(--ease-sharp);
}
.prts-btn--outline:hover { color: var(--background); }
.prts-btn--outline:hover::before { clip-path: inset(0 0 0 0); }
```
`ghost`：悬停时背景变为 `--surface-3`，左侧出现 2px 薄荷竖条（`scaleY 0 → 1`，150ms）。`destructive`：与 outline 结构相同，填充色为 `--alert`、文字为白色，并在左缘加 6px 黄黑警示边。`link`：颜色 `--signal`，悬停时显示下划线，`»` 右移。

#### 面板 / 卡片入场：切角展开 + 错峰

```css
.prts-reveal { animation: prts-reveal 560ms var(--ease-out-expo) backwards; animation-delay: calc(min(var(--i, 0), 12) * 60ms); }
@keyframes prts-reveal {
  0%   { opacity: 0; clip-path: polygon(0 0, 0 0, 0 100%, 0 100%); translate: -12px 0; }
  60%  { opacity: 1; }
  100% { opacity: 1; clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); translate: 0 0; }
}
```
配合一次扫光：面板内的 `<span class="prts-sweep">` 在 `animation-delay + 200ms` 时播放 `pb-sweep`（`left -30% → 120%`、`opacity 1 → 0`，500ms）。应用于 `TelemetryStrip` 各格、`LeaderboardTable` 容器、Quickstart 卡片、控制台各面板、认证表单。**不要对表格行逐行播放 `prts-reveal`**（行数多时太吵），行使用下面的 `prts-row-in`。

#### 排行榜

- **行入场**：`prts-row-in`：`opacity 0 → 1`、`translate: 0 4px → 0`，`delay = min(i, 10) * 30ms`，250ms。
- **悬停扫描光带**：

```css
.prts-row { background-repeat:no-repeat; background-size: 30% 100%; background-position: -60% 0;
  background-image: linear-gradient(90deg, transparent, color-mix(in oklab, var(--primary) 12%, transparent), transparent); }
.prts-row:hover { animation: prts-row-scan 700ms var(--ease-shutter) forwards; background-color: color-mix(in oklab, var(--surface-3) 60%, transparent); }
@keyframes prts-row-scan { to { background-position: 160% 0; } }
```
- **第 1 名**：名次单元格是黄色实心切角牌（`.prts-hex` 的方形版本，`--hazard` 底、`--hazard-foreground` 字），整行左缘为 6px 黄黑警示边；整行每 6s 自动扫过一道黄色光带（`prts-row-scan` 改为黄色 10% 透明度，`6s` 循环，其中前 12% 时间完成扫动，挂 `.prts-loop`）；行尾单元格叠加 `.prts-halftone`（黄色网点）。
- **第 2、3 名**：名次牌为 1px `--text-hi` 描边加 `--text-hi` 文字；左缘 2px `--line-3` 竖条。
- **第 4 名及以后**：名次为 `.prts-num` 两位数，颜色 `--text-lo`，不加任何牌饰。
- **SCORE 列**：数值下方 4px `.prts-segbar`，`--v = score / maxScore`（在组件内由 `entries` 计算，纯展示）。第 1 名使用 `--_fill: var(--hazard)`。
- **Verified**：`<span class="prts-hex prts-hex--mint"><ShieldCheck/> VERIFIED</span>`。Self-reported 为 1px `--line-2` 描边的切角小签（`--cut-xs`），文字 `--text-lo`。
- **表头**：`--surface-ink` 底，Oxanium 600 10px `.18em`，底部 1px `--line-2` + `.prts-ruler`。
- **筛选切换 pending**：`FilterRegion` 的 pending 态在表格顶部显示 2px 薄荷忙碌光条（`prts-busy`），不再只是降低透明度。

#### 实时在线指示灯 `.prts-live`

```css
.prts-live { position:relative; width:8px; height:8px; rotate:45deg; background: var(--primary); flex:none; }
.prts-live::after { content:""; position:absolute; inset:-4px; border:1px solid var(--primary); animation: prts-ping 1.8s var(--ease-snap) infinite; }
@keyframes prts-ping { from { scale:.6; opacity:.9; } to { scale:1.9; opacity:0; } }
```
菱形，不用圆点。离线 / 错误状态改为 `--alert`，不播放动画。必须配套文字（“评测服务在线”）或 `sr-only` 文本。

#### Tab / 筛选机械滑块（`FilterTabs`、`NavLinks`、`TabsList`）

- 当前项指示器是一个独立的 `<span data-indicator>`，`position:absolute; bottom:0; height:2px; background: var(--primary)`，左端附加一个 6×6 的 `--hazard` 方块（像“锁扣”）。
- 位置由 `useLayoutEffect` 测量当前链接的 `offsetLeft / offsetWidth`，写入 `transform: translateX(…)` 和 `width`；过渡 `transform 240ms var(--ease-snap), width 240ms var(--ease-snap)`。
- 切换完成时，锁扣方块播放一次 `prts-latch`：`scale 1.6 → 1`、`opacity .4 → 1`，150ms，像机械咬合。
- 导航 pending（`useTransition`）期间，指示器背景改为流动斜纹：`repeating-linear-gradient(-45deg, var(--primary) 0 4px, transparent 4px 8px)` + `prts-hazard-crawl 600ms linear infinite`（`background-position: 0 → 16px`）。
- 悬停项：出现 `.prts-brackets`（臂长 6px）。
- 减少动效：没有过渡，指示器直接定位。

#### 弹窗战术展开（`Dialog`、`AlertDialog`）

```css
.prts-dialog { animation: prts-dialog-open 300ms var(--ease-snap) backwards; }
@keyframes prts-dialog-open {
  0%   { opacity:.3; clip-path: inset(49.5% 0 49.5% 0); }
  45%  { opacity:1;  clip-path: inset(49.5% 0 49.5% 0); }   /* 先展开一条横线 */
  100% { opacity:1;  clip-path: inset(0 0 0 0); }          /* 再上下张开 */
}
```
- 0–135ms 期间，横线本身由 `scaleX(0 → 1)` 的薄荷 1px 线完成（`.prts-dialog::before` 定位于 50% 高度，`animation: prts-line 135ms var(--ease-sharp) backwards`，结束后 `opacity: 0`）。
- 顶边为 4px 斜纹条：普通弹窗用薄荷斜纹 `repeating-linear-gradient(-45deg, var(--primary) 0 4px, transparent 4px 8px)`；`AlertDialog`（删除 Agent、吊销 Token）用黄黑警示带。
- 四角使用 `.prts-brackets`，`opacity` 恒为 1，从 `inset: -10px` 收到 `-1px`，与展开同步（300ms）。
- 遮罩：`bg-black/70`，叠加扫描线，`fade-in 150ms`；去掉 `backdrop-blur`（低端设备性能差，而且不符合风格）。
- 关闭：`opacity 1 → 0`、`clip-path → inset(49.5% 0 49.5% 0)`，180ms `var(--ease-sharp)`。Base UI 提供 `data-closed`，使用 `data-closed:animate-[prts-dialog-close_180ms_var(--ease-sharp)_forwards]`。
- 标题：中文 + `.prts-micro` 英文，例如 `签发 Token / ISSUE TOKEN`。

#### 数字滚动 `CountUp`

新文件 `src/components/fx/count-up.tsx`：进入视口后从 0 滚动到目标值，900ms，`1-(1-p)^3`；滚动中的数字 `aria-hidden`，最终值放在 `sr-only` 中；减少动效时直接显示终值。只用于 `TelemetryStrip` 和 Hero 状态行，**不用于排行榜表格**。

#### 阶段横幅 `PhaseBanner`（首页排行榜分区标题）

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  （1px 薄荷线 + 刻度尺）
   ❯❯❯❯        LIVE RANKING · 实时排行        ❮❮❮❮
               作 战 记 录
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```
- 全宽色带：高 88px，背景 `linear-gradient(90deg, transparent, var(--surface-1) 20% 80%, transparent)`，右侧叠加 `.prts-halftone`。
- 箭头：4 个 `ChevronRight`，用 `clip-path` 斜切成平行四边形块；每个 `chev-flow 1.6s infinite`，`delay = i * 120ms`（左侧从外向内，右侧镜像）；挂 `.prts-loop`。
- 入场：色带用 `ak-screen-shutter` 式快门擦入：一条 `skewX(-16deg)` 的薄荷光条 `translate -140% → 260%`，600ms `var(--ease-shutter)`；文字在 260ms 后 `prts-reveal`。
- 语义：外层为 `<h2>` 包裹中文；英文 `.prts-micro` 使用 `aria-hidden`（重复信息）。
- 移动端：箭头每侧减为 2 个，高度 64px。

#### 雷达空状态 `EmptyState`（升级）

图标区替换为 96px 雷达盘（同心环 + 扫掠 `6s`，挂 `.prts-loop`）；标签改为双语，例如 `暂无成绩` / `AWAITING AGENT`；底部为一条虚线（对应空座位卡）。`label` prop 保留，并新增 `labelCn`。

#### 其他

- **输入框**：`--surface-ink` 底，1px `--line-2`；聚焦时四角出现薄荷括号（`.prts-brackets` 臂长 8px），边框变为 `--primary`，左侧图标变为薄荷色；不使用 ring 光晕。
- **骨架屏**：`--surface-2` 底 + 一道薄荷扫光（`linear-gradient(90deg, transparent, rgb(78 216 175 / .08), transparent)`，`background-position` 循环，1.4s）。
- **Toast / 复制成功**：`CopyButton` 成功时图标换成 `✓`，同时播放 `prts-latch`；文字“已复制 / COPIED”。
- **滚动条**：6px，滑块 `--line-2`，悬停变为 `--mint-deep`。
- **选区**：`::selection { background: var(--primary); color: var(--primary-foreground); }`。
- **路由入场**：`main > *:first-child` 播放 `prts-screen-in`（`opacity 0 → 1`、`translate: 2rem 0 → 0`，520ms `var(--ease-out-expo)`，对应 ak-ui `ak-screen-body-in`），每次导航时页面重新挂载即触发。不启用实验性 View Transitions。

### 4.5 减少动效矩阵

全局保留 V1 中 `prefers-reduced-motion` 的兜底规则（把所有动画时长降到 0.01ms），并补充：

| 元素 | 正常 | 减少动效 / `data-motion="off"` |
|---|---|---|
| 背景 Canvas 粒子 | 运行 | 不挂载 |
| 背景雷达扫掠、辉光呼吸 | 循环 | 静止（扫掠固定在 45°） |
| 鼠标景深 | 开 | 关 |
| Hero 启动序列 | 2.4s | 跳过，直接显示终态 |
| Hero 循环（路径流动、敌方移动、脉冲、扫描波、盟约环、倒计时） | 循环 | 全部静止，显示 §4.3 规定的代表帧 |
| 面板 `prts-reveal`、行入场 | 播放 | 立即显示 |
| 按钮扫光、悬停 | 播放 | 只保留颜色变化（≤ 80ms） |
| 第 1 名行扫描 | 6s 循环 | 关闭 |
| `.prts-live` 扩散环 | 循环 | 关闭，保留实心菱形 |
| `CountUp` | 滚动 | 直接显示终值 |
| Tab 指示器 | 滑动 | 直接定位 |
| 弹窗展开 | 300ms | 150ms 淡入 |

实现方式：所有装饰循环都挂 `.prts-loop`；在 `globals.css` 中写：

```css
@media (prefers-reduced-motion: reduce) { .prts-loop { animation: none !important; } }
html[data-motion="off"] .prts-loop, html[data-motion="off"] .prts-reveal { animation: none !important; }
```
JS 侧共用 hook `useMotionAllowed()`（`src/components/fx/use-motion.ts`），它组合 `matchMedia("(prefers-reduced-motion: reduce)")`（监听 `change`）与 `data-motion` 属性（`MutationObserver`）。

---

## 5. 逐文件改造清单

> 优先级：**P0** = 本次必须完成；**P1** = 应完成；**P2** = 时间允许再做。
> 新增组件放在 `src/components/fx/`（动效 / 装饰）和 `src/components/prts/`（HUD 构件）。不新增 npm 依赖。

### 5.1 `src/app/globals.css`（P0）

1. 用 §3.1 的值**整体替换** `:root` 与 `.dark` 的颜色 Token（保留所有 shadcn 变量名；新增 `--surface-1/2/3/ink`、`--line-2/3`、`--text-md/dim`、`--mint-hi/glow/deep`、`--hazard(-hi/-foreground/-text)`、`--signal(-foreground)`、`--alert(-text)`、`--risk`）。颜色写十六进制，不用 oklch，方便与参考值核对。
2. `@theme inline` 新增：`--color-hazard`、`--color-hazard-foreground`、`--color-signal`、`--color-signal-foreground`、`--color-alert`、`--color-risk`、`--color-surface-ink`、`--color-surface-2`、`--color-surface-3`、`--color-line-2`、`--color-line-3`；`--font-display: var(--font-oxanium)`；`--font-heading` 改为中文重磅栈。
3. `:root` 新增 §3.3 的 `--cut*`、§4.1 的 motion Token、`--noise-url`。
4. `@layer base`：`body` 加 `isolation: isolate`；`::selection`、滚动条；`h1, h2` 使用 `--font-heading`；`:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }`。
5. `@layer components` 新增：`.prts-panel`（`.prts-frame` 作为别名）及其变体、`.prts-brackets`、`.prts-hazard-tape`、`.prts-hazard-edge`、`.prts-hatch`、`.prts-halftone`、`.prts-hex(--mint/--signal)`、`.prts-tier`、`.prts-segbar`、`.prts-cross`、`.prts-ruler`、`.prts-watermark`、`.prts-display`、`.prts-micro`、`.prts-num`、`.prts-kicker`（升级）、`.prts-btn(--primary/--outline/--ghost/--destructive)`、`.prts-reveal`、`.prts-row`、`.prts-row--lead`、`.prts-live`、`.prts-sweep`、`.prts-dialog`、`.prts-loop`、`.prts-hud-pill`。
6. 在顶层（不放进 `@layer`）写全部 `@keyframes`：`prts-sweep`、`prts-busy`、`prts-reveal`、`prts-row-in`、`prts-row-scan`、`prts-ping`、`prts-pulse-opacity`、`prts-dash-flow`、`prts-radar`、`prts-glow-breathe`、`prts-chev-flow`、`prts-seg-flicker`、`prts-tear`、`prts-wash`、`prts-dialog-open`、`prts-dialog-close`、`prts-line`、`prts-latch`、`prts-hazard-crawl`、`prts-screen-in`、`prts-scan-wave`、`prts-shutter`。
7. §4.5 的减少动效规则。

### 5.2 `src/app/layout.tsx`（P0）

- 增加 `import { Oxanium } from "next/font/google"`：`const oxanium = Oxanium({ variable: "--font-oxanium", subsets: ["latin"], weight: ["500","600","700","800"] })`，并加到 `<html className>`。（实施前在已安装的 `node_modules/next/dist/docs` 中核对 `next/font` 用法；现有 `Geist` 的写法可以作为直接参照。）
- `<head>` 中放置读取 `prts-motion` 的内联脚本（3 行，`dangerouslySetInnerHTML`，设置 `document.documentElement.dataset.motion`）。
- `<ThemeProvider>` 内第一个子元素为 `<PrtsBackdrop />`。
- `<main>` 加 `relative`；跳转链接样式改为薄荷实心切角。

### 5.3 新增组件

| 文件 | 优先级 | 职责 | 要点 |
|---|---|---|---|
| `src/components/fx/use-motion.ts` | P0 | `useMotionAllowed()`、`usePointerDepth(ref)` | 见 §4.2 / §4.5；SSR 默认返回 `false`（不在服务端假设可以播放动效） |
| `src/components/fx/prts-backdrop.tsx` | P0 | 全局背景 L0–L6 | `"use client"`；`aria-hidden`；Canvas 逻辑放在同文件内的 `useEffect`；`variant` 由 pathname 推导；水印词映射见 §3.3 I |
| `src/components/fx/tactical-board-hero.tsx` | P0 | Hero 沙盘 | §4.3；地块数据用常量数组声明，SVG 由 map 生成；路径 `d` 字符串由同一组格坐标计算，供 SVG 和 `offset-path` 共用 |
| `src/components/prts/rook-mark.tsx` | P0 | 点阵城堡徽记 | props `size: "sm" \| "lg"`；位掩码（9 列，`1` 为点，`2` 为薄荷核心）：`["101101101","111111111","011111110","001111100","001111100","001121100","001111100","001111100","011111110","111111111","111111111"]`；`lg` 带方括号外框；启动时圆点按行错峰淡入，每行 40ms（`.prts-reveal` 的简化版） |
| `src/components/prts/seg-display.tsx` | P0 | 七段数码 | props `value: string`（数字和 `-`）、`label?`；每位 20×36 的 SVG。段多边形：a `4,0 16,0 13,3 7,3`；b `17,1 17,17 14,14 14,4`；c `17,19 17,35 14,32 14,22`；d `4,36 7,33 13,33 16,36`；e `3,19 6,22 6,32 3,35`；f `3,1 6,4 6,14 3,17`；g `4,18 7,16.5 13,16.5 16,18 13,19.5 7,19.5`。数字映射：0 abcdef、1 bc、2 abged、3 abgcd、4 fgbc、5 afgcd、6 afgedc、7 abc、8 全部、9 abcdfg。外层设置 `skewX(-8deg)`、`role="img"`、`aria-label={value}` |
| `src/components/prts/bond-ring.tsx` | P0 | 盟约档位环 | props `segments=6`、`lit`、`tiers=[3,6]`、`animate?`；SVG 圆弧，段间留 6° 空隙；未点亮段 `--line-2`，点亮段 `--primary`；顶部竖条 Ⅰ–Ⅲ |
| `src/components/prts/hud-pill.tsx` | P1 | 胶囊 HUD 顶栏 | Hero 使用；props 为若干 slot |
| `src/components/prts/phase-banner.tsx` | P0 | 阶段横幅 | §4.4 |
| `src/components/fx/count-up.tsx` | P1 | 数字滚动 | §4.4 |
| `src/components/motion-toggle.tsx` | P1 | 动效开关 | §4.2 |
| `src/components/prts/utc-clock.tsx` | P2 | Hero 状态行 UTC 时钟（`SegDisplay` 小号） | 挂载后才渲染（服务端输出 `--:--`），每秒更新；`aria-hidden`，旁边放 `sr-only` 的“UTC 时间” |

### 5.4 修改现有组件

| 文件 | 优先级 | 改动 |
|---|---|---|
| `src/components/ui/button.tsx` | P0 | 基础类去掉 `rounded-lg`、`bg-clip-padding`、`focus-visible:ring-3`，改为 `prts-btn focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`；`default` → `prts-btn--primary`；`outline` → `prts-btn--outline`；`ghost` → `prts-btn--ghost`；`destructive` → `prts-btn--destructive`；`secondary` → `--surface-2` 底加 `--line-2` 内描边；`link` → `text-signal`。所有尺寸去掉 `rounded-[…]`。`lg` 高度改为 44px（`h-11`），`px-5`。**不改 props / API。** |
| `src/components/ui/dialog.tsx` | P0 | Popup 去掉 `rounded-xl`、`shadow-2xl`、`zoom-in-95`、`fade-in-0`，加 `prts-panel prts-dialog`；内部插入顶边斜纹条与 `.prts-brackets`；Overlay 改为 `bg-black/70`，去掉 blur；Footer 去掉 `rounded-b-xl`，改为 `--surface-ink` 底。关闭按钮保留 `sr-only` 文本，并把 “Close” 改为“关闭”。 |
| `src/components/ui/alert-dialog.tsx` | P0 | 同上，顶边使用黄黑警示带；确认按钮使用 `destructive` |
| `src/components/ui/tabs.tsx` | P1 | `TabsList` 去掉 `rounded-lg`、`bg-muted`，改为底部 1px `--line-2`；`TabsTrigger` 去掉 `rounded-md`、`shadow`；`data-active` 使用 §4.4 的滑块（Base UI 提供 `TabsPrimitive.Indicator`，先查已安装包的类型再用；不存在时按 FilterTabs 的测量方案实现） |
| `src/components/ui/badge.tsx` | P1 | 去掉圆角，使用 `--cut-xs` 左上切角；`outline` 改为 Oxanium 600 10px `.14em` |
| `src/components/ui/input.tsx`、`textarea.tsx` | P1 | §4.4 输入框规格；聚焦括号需要外包一层 `span`，或在 `has-[:focus-visible]` 时于父级 `.prts-field` 上显示括号——采用 `.prts-field` 方案，避免改 Input API |
| `src/components/ui/card.tsx` | P2 | 未被页面直接使用则不改；若被使用，换成 `prts-panel` |
| `src/components/ui/skeleton.tsx` | P1 | 薄荷扫光骨架 |
| `src/components/ui/table.tsx` | P1 | `TableRow` 默认加 `prts-row`；`TableHead` 统一表头样式 |
| `src/components/site-header.tsx` | P0 | 高度 56px；背景 `color-mix(in oklab, var(--background) 82%, transparent)` + `backdrop-blur-sm`（Header 保留模糊，面积小）；Logo 改为 `RookMark size="sm"`（5×6 点阵简化版）+ `PRTS` 白色 + `.RUN` 薄荷，Oxanium 700 `.22em`，下方 `.prts-micro` `STRONGHOLD PROTOCOL ARENA`（`lg` 以上显示）；底边改为 1px `--line-2`，左端叠加 64×3px 的 `.prts-hazard-tape`，紧接一段 120×1px 薄荷线（替换不可见的 1px 斜纹）；右侧依次为 `.prts-live` + `ONLINE`（`md` 以上）、`MotionToggle`、`ThemeSwitcher`、`AuthStatus`、`MobileMenu` |
| `src/components/nav-links.tsx` | P0 | Oxanium 600 12px `.18em`；链接文案改为双语：桌面端主文显示英文 `LEADERBOARD / CONSOLE / API DOCS`，`title` 属性给中文；移动端显示“排行榜 LEADERBOARD”；滑动指示器与悬停括号按 §4.4 实现 |
| `src/components/mobile-menu.tsx` | P1 | 抽屉从右侧以 `clip-path inset(0 0 0 100%) → inset(0)` 展开，250ms；当前项左缘为 3px 薄荷竖条；抽屉底部放 `RookMark` 加版本微标签 |
| `src/components/theme-switcher.tsx` | P1 | 显示 `TERMINAL` / `ARCHIVE` 双档切换，滑块为黄色锁扣；保持现有 next-themes 逻辑 |
| `src/components/site-footer.tsx` | P1 | 上沿为低调的山脊线 SVG（高 24px，`--line-2` 描线）；左侧 `.prts-micro` `PRTS.RUN // STRONGHOLD PROTOCOL ARENA`；中间保留原免责声明（文字必须保留：“非官方粉丝项目，与 Hypergryph 无关联”）；右侧 `.prts-micro` `WEB ARENA · sp-ai/1` 加 GitHub 链接 |
| `src/components/prts/section-heading.tsx` | P0 | 改为双语结构：`kicker`（英文，`.prts-kicker`）+ `title`（中文，800 字重，20px）；标题左侧 3px 薄荷竖条；右侧 `actions` 保持不变；底部为 1px `--line-1` 加 `.prts-ruler`（宽 120px，靠右）；新增可选 prop `index`（如 `"02"`），以 `.prts-num` 在 kicker 前显示 |
| `src/components/prts/filter-tabs.tsx` | P0 | 滑块指示器（§4.4）；`FilterRegion` 的 pending 态改为忙碌光条；`suite` 变体每个 Tab 前加 `.prts-tier`（按难度映射 Ⅰ–Ⅲ，只用已有的 `difficulty` 字段，映射表放在组件内） |
| `src/components/prts/empty-state.tsx` | P0 | 雷达空状态（§4.4） |
| `src/components/prts/code-block.tsx` | P1 | 头部为 32px `--surface-ink` 栏：左侧 3 个 6px 方块（薄荷 / 黄 / `--line-3`），中间 `.prts-micro` `TERMINAL // QUICKSTART`，右侧放语言 Tab 和复制按钮；主体加 `.prts-panel--cut-sm`，背景 `--surface-ink`，并加扫描线；光标行末加闪烁块 `▍`（`blink 1s steps(1) infinite`，`.prts-loop`） |
| `src/components/prts/error-banner.tsx`、`route-error.tsx` | P1 | 红色系：左缘 6px 警示边换成红黑斜纹；标题双语，如“通讯中断 / SIGNAL LOST”；挂载时播放一次 `prts-tear` |
| `src/components/leaderboard/telemetry-strip.tsx` | P0 | 每格是独立的 `.prts-panel--cut-sm` HUD 牌（格间距 8px，取代共用边框的表格）；`dt` 用 `.prts-micro` 加图标（ACTIVE SUITES → `Grid3x3`、RANKED AGENTS → `Castle`、EVAL RUNS → `Activity`、PROTOCOL → `.prts-live`）；`dd` 用 Oxanium 700 `clamp(1.75rem, 3vw, 2.5rem)`；底部 4px `.prts-segbar`（装饰性，`--v` 取值 `.35 / .6 / .8 / 1`，固定）；右上角 `.prts-halftone`；`prts-reveal` 错峰；数字使用 `CountUp`。props 不变 |
| `src/components/leaderboard/leaderboard-table.tsx` | P0 | §4.4 排行榜全部规格；`maxScore = Math.max(...entries.map(e => e.compositeScore))`，只在组件内计算；骨架态保持行高 40px（避免布局跳动） |
| `src/components/auth/auth-page.tsx` | P0 | 见 §5.5 `/(auth)` |
| `src/components/auth/auth-form.tsx` | P1 | 只改样式：表单面板 `.prts-panel`，宽 400px；标签双语（“邮箱 EMAIL”）；字段使用 `.prts-field`；提交按钮全宽 `size="lg"`，文案后加 `»`；GitHub 按钮用 outline；错误条使用新的 `error-banner`。**不改校验 / 提交逻辑** |
| `src/components/console/*` | P1 | 见 §5.5 `/console` |

### 5.5 逐页面

#### `/`（`src/app/page.tsx`，P0）

```
<section hero>  grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 items-center, pt-12 lg:pt-20, min-h-[min(78vh,720px)]
  左列：
    <p class="prts-kicker">PRTS // STRONGHOLD PROTOCOL ARENA</p>
    <RookMark size="lg" class="mt-6" />                         ← lg 以上显示；移动端隐藏（沙盘承担识别）
    <p class="prts-display mt-6">STRONGHOLD PROTOCOL</p>
    <p class="prts-display text-primary">ARENA · SIMULATION</p>
    <h1>卫戍协议<br/><span>算法与 Agent </span><span class="text-primary prts-glow">竞技场</span></h1>   ← 文本内容与 V1 完全一致
    <p 描述>（V1 原文）
    CTA：[获取 API Token »]（primary lg + brackets）[阅读接入文档]（outline lg）
    状态行：<.prts-live/> 评测服务在线 · PROTOCOL sp-ai/1 · <UtcClock/>（P2）
  右列：<TacticalBoardHero />
  装饰：hero 左上、右下各一个 .prts-cross；底边 .prts-ruler 全宽
</section>
<TelemetryStrip />                                             ← Suspense 结构不变
<PhaseBanner cn="作战记录" en="LIVE RANKING · 实时排行" />       ← 替换 SectionHeading("LEADERBOARD")
<FilterRegion> … </FilterRegion>                              ← 结构不变
<section quickstart>
  <SectionHeading index="03" kicker="QUICKSTART" title="三步接入" … />
  左：三张“规程流程卡”：每张卡左侧为 40px 黄色实心步骤牌（01 / 02 / 03，Oxanium 800，墨色字）；卡片 .prts-panel--cut-sm；卡间用 1px 青色虚线竖向连接（dash 流动，.prts-loop）
  右：<CodeBlock />
</section>
```

- `.prts-glow`：`text-shadow: 0 0 24px rgb(23 249 183 / .35)`，只在暗色模式生效。
- 移动端（< 1024px）：单列，沙盘放在 CTA 下方；h1 字号 `2.5rem`；状态行换行。
- 不改数据获取函数，不改 `searchParams` 逻辑。

#### `/login`、`/register`（`src/components/auth/auth-page.tsx`，P0）

- 布局：`min-h-[calc(100dvh-56px-footer)]`，内容垂直居中，`max-w-[420px]`。
- 自上而下：`RookMark lg`（居中，带方括号）→ `.prts-display` `STRONGHOLD PROTOCOL` → `.prts-display text-primary` `ALLIANCE`（登录）/ `ENLIST`（注册）→ h1 “登录 PRTS.RUN” / “注册 PRTS.RUN”（中文 800，`2rem`）→ 说明 → 表单面板 → 切换链接。
- 背景由 `PrtsBackdrop variant="auth"` 提供：左侧雷达、右上 `TARGET POINT` 靶环（`--risk` 色，`3.2s` 脉冲，`.prts-loop`）、底部双层山脊线（SVG，薄荷 1px 描线 + `linear-gradient(to top, rgb(23 249 183 / .08), transparent)` 填充；第二层 `opacity .5`，`translateY 24px`）、散布 4 个 `.prts-cross`。
- 表单面板 `prts-reveal`；面板底部 `.prts-micro` `SECURE CHANNEL · BETTER AUTH`。
- 保留 `returnPath` 校验、`redirect`、Suspense，全部不改。

#### `/console`（`src/app/console/page.tsx` 及 `src/components/console/*`，P1）

- 页头：`.prts-kicker` `OPERATOR CONSOLE` + h1 “开发者控制台”；右侧用户信息改成“座位牌”样式：`P1 · SEAT 01`（`.prts-micro`）+ `@name` + 邮箱；左侧 3px 薄荷竖条。
- `TelemetryStrip` 同首页。
- `AgentList`：每个 Agent 是一张座位卡（参考 `room.jpg`）：头部 `.prts-micro` `AGENT 0{n}` 加类别签；左侧 3px 状态竖条（已选中为薄荷，其余 `--line-2`）；选中卡显示 `.prts-brackets`（常亮）；右侧放一个小号 `BondRing segments={3} lit={tokenCount}`，表示 Token 数（上限为 3 时直接映射；若实际上限不同，读取现有 `console-api.ts` 中的常量，不得硬编码新业务规则）；“新建”按钮 primary sm。
- `TokenTable`：表格样式同排行榜（无第 1 名特效）；Token 前缀使用 `.prts-num`；吊销按钮为 destructive ghost；“签发 Token”弹窗按 §4.4 实现。
- `SuitesTable`：难度列使用 `.prts-tier` 加 `--risk` 色难度签；`isRanked` 使用 `.prts-hex--mint` `RANKED`。
- `EnvSnippet`：使用 `CodeBlock` 的终端样式。
- `loading.tsx` / `ConsoleSkeleton`：新的骨架屏 + 顶部一条忙碌光条，配文 `.prts-micro` `ESTABLISHING LINK…`。
- `error.tsx`：新的 `route-error`。

#### `/docs`（`src/app/docs/page.tsx`，P1）

- 当前是占位页。改为：`.prts-kicker` `REGULATION // API DOCS` → h1 “接入规程” → 全宽**黄黑施工警示带**（高 28px，带文字层：`--hazard-foreground` 底块上写 `UNDER CONSTRUCTION · 文档建设中`，带子背景 `prts-hazard-crawl 1.2s linear infinite`，`.prts-loop`）→ 一张 `.prts-panel` “规程卡”，内含 Quickstart 链接（`»`）与 `PROTOCOL sp-ai/1` 信息。
- 水印 `REGULATION`。

#### 全局错误页（`src/app/error.tsx`，P1）

红色系 `route-error`：标题“通讯中断”，`.prts-micro` `SIGNAL LOST`；背景加一次 `prts-tear`；重试按钮 primary。

---

## 6. 性能、无障碍与移动端

### 6.1 性能预算

| 项 | 预算 |
|---|---|
| 新增客户端 JS（gzip，`PrtsBackdrop` + `TacticalBoardHero` + `CountUp` + hooks + `MotionToggle`） | ≤ 9 KB |
| 新增 CSS（gzip） | ≤ 8 KB |
| 新增字体 | Oxanium latin 子集（`next/font` 自托管，约 4 个字重；如果体积超过 60 KB，削减到 600 / 700 两个字重） |
| 首页 LCP | 不因 V2 增加超过 100ms。LCP 元素是 h1 文本：**h1 不加任何入场动画**，首帧直接显示 |
| CLS | 0（沙盘容器固定 `aspect-ratio`，HUD 字体加载前后尺寸不变；七段数码是 SVG） |
| 主线程 | 背景 Canvas ≤ 1ms / 帧（30fps）；页面空闲时 Performance 面板中无长任务 |
| 合成层 | `will-change` 只给 Canvas 和沙盘倾斜容器；禁止全局使用 |

> `TacticalBoardHero` 与 `PrtsBackdrop` 都是客户端组件，但都只渲染装饰。它们不能包住任何服务端内容，也不能放在 Suspense 边界内阻塞数据流；直接作为同级元素渲染。

### 6.2 无障碍

- 所有装饰元素（背景、沙盘、水印、准星、刻度、半调、箭头、雷达）设置 `aria-hidden="true"`，并不可聚焦。
- 信息不能只由颜色或动画表达：在线状态配文字；第 1 名配名次数字；Verified 配文字。
- 焦点：`outline 2px var(--ring)`，`offset 2px`，由于切角只在伪元素上，焦点框不会被裁切；暗色模式 `#59F4CA` 与 `#0C0F0E` 的对比度 > 10 : 1，浅色模式 `#0A7A5C` 为 4.95 : 1。
- 对比度：§3.1 的所有文字组合 ≥ 4.5 : 1；`--text-dim` 仅用于装饰；黄色在浅色模式下绝不做文字色。
- 闪烁：薄荷冲洗只发生一次，峰值 `opacity .5`，且为低饱和大面积渐变，不构成每秒 3 次以上的闪光。
- WCAG 2.2.2：`MotionToggle` 提供暂停。
- 双语中的英文微标签与中文重复时设置 `aria-hidden`，避免读屏重复朗读。
- 键盘：Tab 滑块不改变原有的链接 / Tab 语义；弹窗焦点管理沿用 Base UI。

### 6.3 移动端

| 断点 | 规则 |
|---|---|
| < 360px | 不渲染沙盘，改为静态 `RookMark` + `BondRing` |
| < 640px | 沙盘 6 × 4，无景深；HUD 简化；`PhaseBanner` 每侧 2 个箭头；水印 `font-size: 5rem` |
| < 768px 或 `pointer: coarse` | 无 Canvas 粒子，无鼠标景深；雷达保留（纯 CSS），但 `opacity .35` |
| < 1024px | Hero 单列；遥测 2 × 2 |
| 触摸目标 | 所有按钮 / Tab ≥ 44px 高（`max-sm:h-11`） |

---

## 7. 验收要点

Worker 完成后必须逐项执行，并在 PR 描述中给出截图和命令输出：

1. `pnpm lint`、`pnpm build` 通过（最终代码上实际运行）。
2. `git diff --name-only` 只包含 `src/app/globals.css`、`src/app/layout.tsx`、`src/app/page.tsx`、`src/app/(auth)/**`、`src/app/console/**/*.tsx`、`src/app/docs/**`、`src/app/error.tsx`、`src/components/**`、`docs/design/**`；**不得出现** `src/app/api/**`、`src/db/**`、`src/lib/**`（`utils.ts` 除外）、`package.json`、`pnpm-lock.yaml`、`next.config.ts`。
3. 渲染截图（`pnpm dev` 启动后用真实浏览器截取）：
   - `/`、`/login`、`/console`、`/docs` × {Terminal, Archive} × {1440×900, 390×844}，共 16 张；
   - `/` 在启动序列 0.5s、1.5s、3s 三个时间点的截图；
   - 打开“签发 Token”弹窗的截图，以及悬停主按钮扫光过程中的截图。
4. **“一眼认出”检查**：把首页 1440×900 截图与 §1.2 的 `asset-download-title.png`、`prep.jpg` 并排对比，至少能指认出：薄荷协议色、点阵城堡、宽字距 `STRONGHOLD PROTOCOL`、黄黑警示边地块、青色虚线路径、红 / 蓝线框立方体、七段数码、双语标签、噪点颗粒。
5. 减少动效：DevTools 模拟 `prefers-reduced-motion: reduce`，确认 §4.5 的每一行；再切换 `MotionToggle` 为关，确认同样效果，并在刷新后保持。
6. 性能：Chrome Performance 录制首页 10s（暗色、1440 宽）：脚本单帧 ≤ 1ms，无掉帧长任务；切换到后台标签页后，rAF 停止。
7. 对比度：用 axe DevTools 或 Lighthouse 无障碍检查 `/`、`/login`、`/console`，零对比度错误。
8. 键盘：Tab 遍历 Header → Hero CTA → 筛选 Tab → 表格 → Quickstart，焦点框在所有切角按钮上完整可见。
9. 无 JS：禁用 JavaScript 加载 `/`，h1、排行榜、Quickstart 全部可见（入场动画不得导致内容隐藏）。
10. 版权：`public/`、`src/` 中不新增任何位图；全部图形为代码绘制的 SVG / CSS / Canvas；无 Hypergryph 官方 Logo、干员立绘、Spine、游戏 UI 切图；Footer 免责声明保留。

---

## 8. 版权与边界

- **只借鉴语法，不复制资产**：配色、几何、动效参数可以参考；所有图形均原创绘制。点阵城堡徽记的位掩码为本项目自行设计，不描摹任何官方或同人项目的图像。
- 不使用以下名称作为装饰文本：干员名、阵营盟约名（“精准”“拉特兰”等）。沙盘与 HUD 只用中性词：“回合”“作战阶段”“休整期”“盟约档位”“COVENANT”“SIM PREVIEW”。
- 不引用 `sganggs/Stronghold-Protocol` 中的 `public/` 图片、精灵图或字体；该项目只作为色值与动效时序的参考。
- 研究时下载的参考仓库保存在系统临时目录，已在交付后删除，未进入本仓库。
