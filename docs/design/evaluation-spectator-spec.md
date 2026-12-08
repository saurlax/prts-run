# Evaluation Spectator: Replay & Live View Spec

> Status: implementable. Issue: [#12](https://github.com/saurlax/prts-run/issues/12).
> Visual language: [prts-ui-v2-arknights-overhaul.md](./prts-ui-v2-arknights-overhaul.md) (tokens, panels, motion). This document only adds what the spectator needs.
> Components: `src/components/spectator/**`. View-model contract: `src/components/spectator/types.ts`.

## 1. Scope

| Surface | Route | Owner (Phase 2) |
|---|---|---|
| Agent detail | `/agents/[slug]` | Worker page → `AgentDetailView` |
| Run detail | `/runs/[id]` | Worker page → `RunDetailView` |
| Match replay / live | `/matches/[id]` | Worker page → `MatchSpectatorView` |
| Entries | `/` leaderboard, `/console` | Worker → Agent link (`/agents/[slug]`) & `SpectateLink` |

Out of scope for the UI layer: fetching, polling, authorization, frame capture. Components accept plain props and callbacks.

## 2. Information architecture

### 2.0 `/agents/[slug]`

```
排行榜 / Agent name
[AGENT DOSSIER // LLM]                              创建于 3 周前
Agent name
@owner/slug  [LLM]  [PRIVATE?]  [ARCHIVED?]
┌ description · 语言 TypeScript · 模型 … · ↗ repoUrl ──────────┐
[● LIVE  Ⅰ 卫戍协议·标准套件  v0.4.1  11/20 局  ▮▮▮▯▯  进入实时观战 »]   ← only when liveRuns.length > 0

套件最佳成绩  BEST STANDINGS                                     ← omitted when standings is empty
┌ Ⅰ 标准套件        [SELF-REPORTED] ┐ ┌ Ⅱ 险境套件        [VERIFIED] ┐
│ ARENA SCORE 812.45     最佳评测 » │ │ ARENA SCORE 674.10 最佳评测 » │
│ ▮▮▮▮▮▮▮▮▮▮▯▯                     │ │ ▮▮▮▮▮▮▮▮▯▯▯▯                   │
│ WIN 85.0% · BOSS 68.0% · RND 14.2 │ │ WIN 65.0% · BOSS 54.0% · …   │
└──────────────────────────────────┘ └───────────────────────────────┘

排位评测记录  RANKED RUNS
[全部套件] [Ⅰ 标准套件] [Ⅱ 险境套件]            [全部状态] [评测中] [已完成]
┌ STATUS ┬ SUITE ┬ TIER ┬ PROGRESS ┬ SCORE ┬ WIN% ┬ BOSS% ┬ RND ┬ DECISION ┬ STARTED ┬ ACTION ┐
│ ● LIVE │ Ⅰ 标准│ SELF │ 11/20    │ —     │ 72.7 │ 27.4  │ 14.6│ 812 ms   │ 30分前  │ LIVE » │
│ DONE   │ Ⅰ 标准│ SELF │ 20/20    │ 812.5 │ 85.0 │ 68.0  │ 14.2│ 742 ms   │ 3时前   │ 详情 » │
│ DONE   │ Ⅱ 险境│ VER  │ 20/20    │ 674.1 │ 65.0 │ 54.0  │ 13.8│ 615 ms   │ 1天前   │🔒聚合战绩»│
└────────┴───────┴──────┴──────────┴───────┴──────┴───────┴─────┴──────────┴─────────┴────────┘
第 1 页 · 共 24 次排位评测                                      [‹ 上一页] [下一页 ›]

最近练习赛  PRACTICE MATCHES · OWNER ONLY                        ← rendered ONLY when isOwner && practices.length > 0
```

- **Navigation hierarchy**: Leaderboard (`/`) → Agent detail (`/agents/[slug]`) → Run detail (`/runs/[id]`) → Match spectator (`/matches/[id]`). Every downstream header links back up cleanly (`/matches/[id]` → `/runs/[id]` & `/agents/[slug]`; `/runs/[id]` → `/agents/[slug]`; `/agents/[slug]` → `/`).
- **Dossier & safety**: `PRIVATE` (`isOwner && !isPublic`) and `ARCHIVED` (`archivedAt`) badges surface owner-only state. External `repoUrl` is strictly validated to `http://` or `https://` before rendering `<a target="_blank" rel="noopener noreferrer">`.
- **Responsive runs list**: Desktop (`lg` ≥ 1024px) renders a full `Table` inside `.prts-panel`; tablet/mobile (`< 1024px`) switches to a 1–2 column card grid (`RunCard`) so there is zero horizontal overflow on 375px viewports.
- **Sandbox runs**: Rows with `sandbox_verified` (or `canSpectate === false`) remain clickable into `/runs/[id]` for aggregate results, labeled `🔒 聚合战绩` so expectations stay clear.
- **Owner practices**: Strictly gated on `isOwner === true`; non-owners never see the section.

### 2.1 `/runs/[id]`

```
[EVAL RUN // 1F3E9A52]                          [● RUNNING]
Ⅰ 卫戍协议 · 标准套件                              开始于 30 分钟前
Agent  @owner/slug  v0.4.1  [SELF-REPORTED|VERIFIED]
[sandbox notice — only when sandbox_verified]
┌ ARENA SCORE ┬ WIN % ┬ AVG RND ┬ BOSS DMG ┬ AVG LP ┬ DECISION ┬ TOKEN ┐   ← 8-col strip (lg), 4 (sm), 2 (mobile)
评测进度 11/20 ▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯▯▯   ◆进行中 2 ◆胜利 8 ◆失败 2 ◆超时 1 ◇待命 7
对局矩阵  MATCH MATRIX
[#01 WIN][#02 WIN][#03 LOSS][#04 WIN][#05 TIMEOUT]   ← 5 cols (lg), 4 (sm), 2 (mobile)
[#12 ◆LIVE R09] …  [#14 QUEUED (dashed)] …
```

- The score is the only glowing figure on the page (`prts-glow`, halftone corner).
- The progress bar is a `prts-segbar` with `--segs = totalMatches`, so each segment is one match.
- Matrix cell = one match. The left inset bar encodes the outcome (mint = WIN, alert = LOSS/ERROR, risk = TIMEOUT/ABORTED). LIVE cells use a mint border, a tinted fill and the pulsing `prts-live` diamond. QUEUED cells are dashed at 70% opacity.
- A cell is a link to `/matches/[id]` only when `spectatable`. Sandbox cells show a lock glyph and are not links.

### 2.2 `/matches/[id]`

Desktop (`lg` ≥ 1024px), grid `minmax(0,1fr) | minmax(320px,380px)`, `items-start`:

```
MATCH 07/20 // SEED 1042                         [ WIN ]
第 07 局  Agent name   Ⅰ suite · SOLO · SELF-REPORTED · 开始于…
┌──────────── 战术沙盘 TACTICAL FIELD ─────────┐ ┌─ HUD ──────────────┐
│ col numbers                                 │ │ [● LIVE]  STEP 012/030
│ row  ▣▣▣▣▣ board SVG (rows × cols window)    │ │ 回合[04] (休整期) ♜27
│ …                                           │ │ ROUND | LP ♜ | FUNDS │
│ inspector strip (selected piece)            │ │ Boss pool segbar     │
│ 备战席 BENCH 10 slots | 暂存区 TEMP 5 slots   │ │ 决策 812ms · Token   │
│ 调度中心 SHOP  LV 3/6  升级 7  刷新 2         │ ├─ 盟约 COVENANT ─────┤
└─────────────────────────────────────────────┘ │ BondRing × n         │
┌─ playback ──────────────────────────────────┐ ├─ 操作流 | 回合战报 ──┤
│ ‹ ▶ › [0.5x 1x 2x 4x]        [回到实时]      │ │ #013 R04 · 休整期 …  │
│ ◆━━━━━━━━━━━━━━━━━━━ (round ticks)          │ │ ✓ 购买 1 号位 · 芙蓉 │
│ ROUND [R01][R02][R03][R04]…                 │ │ ✗ 购买 2 号位 NO_FUNDS│
│ Space 播放/暂停  ← → 单步                    │ └──────────────────────┘
└─────────────────────────────────────────────┘
```

Mobile (< 1024px): single column in DOM order **HUD → board panel + playback → bonds → log**. The board SVG keeps `min-width: 520px` inside a horizontal scroller so unit labels stay ≥ 9px; racks collapse to 5 columns; shop to 3 columns; touch targets grow to ≥ 36–44px (`max-sm:` sizes).

### 2.3 Entries

| Place | Element | Behavior |
|---|---|---|
| Leaderboard row (`/`) | Clickable Agent name in the AGENT cell → `/agents/[slug]` | Direct entry to the Agent dossier and full run history. **Remove** the secondary「最佳评测」sub-link under the agent name to keep the leaderboard cell uncluttered. |
| Leaderboard row with a running run | Optional `SpectateLink live href="/runs/{runId}"` | Mint LIVE pill with pulsing diamond when an evaluation is active. Max one per row. |
| `/agents/[slug]` | Live bar, standing cards, ranked runs table/cards, owner practice list | Standing cards jump to `/runs/[bestRunId]`; ranked runs jump to `/runs/[id]`; practice matches jump to `/matches/[id]`. |
| Console → agent card / run history | Agent name links to `/agents/[slug]`; recent runs link to `/runs/[id]`; practice matches link to `/matches/[id]` | Running items first. |
| `/runs/[id]` header | 「返回 {agent.name}」 back link + clickable Agent name → `/agents/[slug]` when `agent.slug` is non-empty | Falls back to plain text if the Agent was deleted (`slug === ""`). |
| `/matches/[id]` header | 「返回评测详情」 when `runId` exists (or 「返回 {agent.name}」 for practice matches) + clickable Agent name → `/agents/[slug]` when `agent.slug` is non-empty | — |

## 3. State matrix

### 3.1 Match view (`MatchMetaView.access` × data status)

`access` is decided by the server (authorization + data availability). The UI never infers it from the tier.

| State | Trigger | Board / controls | HUD | Log | Notes |
|---|---|---|---|---|---|
| `LIVE` following | `access=LIVE`, no `initialStep` | Shows newest frame; play button disabled; "实时跟随中" + pulse | `LIVE` badge | Current = newest action | Caller appends frames; view stays pinned. |
| `LIVE` detached | User seeks / steps / pauses | Frame at playhead; **「回到实时」** primary button appears; hint "已脱离实时 · 新帧仍在后台接收" | `LIVE` badge | Future actions dimmed (50%) | Playing forward to the head re-pins automatically. |
| `LIVE → REPLAY` | `access` flips while mounted | Pinned view lands on the final frame | `REPLAY` badge, outcome box in header | — | One-shot `role=status` notice「对局已结束，已切换为回放模式」. |
| `REPLAY` | `access=REPLAY` | Play/pause, `0.5x/1x/2x/4x`, ‹ ›, scrubber with round ticks, round chips | `REPLAY` badge | Click an action to seek | 1x = 900 ms per step. Stops at the last frame. |
| `SANDBOX_LOCKED` | `access=SANDBOX_LOCKED` | Replaced by the sealed panel: hazard tape top edge, halftone lock tile, `SANDBOX SEALED // TRAJECTORY CLASSIFIED`, summary grid | — | — | No frames are requested. |
| `LEGACY_NO_FRAMES` | `access=LEGACY_NO_FRAMES` | Archive panel: `ARCHIVE // NO FRAME DATA`, summary grid, optional `legacyActions` log | — | Inside panel | — |
| EMPTY | `LIVE`/`REPLAY` and `frames=[]`, `status=ready` | Radar empty state: LIVE「等待 Agent 首次决策」/ REPLAY「暂无帧数据」 | — | — | — |
| LOADING | `status=loading`, `frames=[]` | Two-column `prts-skeleton` layout | — | — | With frames present, loading is silent (append). |
| ERROR | `status=error`, `frames=[]` | Alert panel +「重新连接」(`onRetry`) | — | — | With frames present, the banner shows above the grid and playback keeps working. |

### 3.2 Run view

| State | Rendering |
|---|---|
| `running` | Mint status pill with pulse; score sub-label「评测完成后定榜」; LIVE cells link to live view. |
| `completed` | Neutral status pill; completion time. |
| `failed` | Alert status pill; progress fill switches to `--alert`. |
| `sandbox_verified` | Hazard-edge note「沙箱验证评测 · 轨迹已封存」; cells non-interactive with lock glyph. |
| No matches yet | Radar empty state「对局尚未创建」. |

## 4. Board rendering rules

Source: engine `GEO` (19 × 21 grid, row 0 = bottom; normal field rows 9–12, cols 0–10; own deploy region rows 9–12, cols 2–10; hand row 7 × 10; temp row 8 × 5) and `aiDigest.geometry`.

- **Window**: `geometry.rows`/`cols` are inclusive engine ranges. The highest row renders at the top. Cell 56, gap 6 (viewBox units); column numbers above, row numbers on the left (`--text-lo`, 9px).
- **Terrain**: `ground` `--surface-3`; `high` `--surface-2` + 4px hazard-tape stroke; `road` surface-3 mixed 16% signal; `spawn` road + red wire cube (⚠); `goal` road + signal wire cube; `blocked` ink + X crate; `water` ink mixed signal + wave lines. Every tile has a 6px lip (`prts-tile-thickness`) like the hero board.
- **Deployability**: corner ticks turn mint (75%) on deployable tiles; melee = small square, ranged = small diamond in the top-right corner. Non-deployable ticks stay `--line-3`.
- **Routes**: halo (6px signal, 22%) + 2px dashed signal flowing spawn → goal (`prts-dash-flow 1.2s`, disabled under reduced motion).
- **Units** (`BoardUnitView`):
  - Operator: cut-corner chip (same 45° cut as `.prts-panel`), ink fill, mint 1.5px stroke; **elite** = hazard 2px stroke + hazard corner flag.
  - Summon (`kind=token`): dashed signal circle, `×n` stack count.
  - Tier: white-on-ink roman badge (`Ⅰ–Ⅵ`) at top-left, mirrors `.prts-tier`.
  - Facing: filled triangle outside the chip edge, rotated `RIGHT 0° / DOWN 90° / LEFT 180° / UP −90°`.
  - Equipment: up to 3 hazard diamonds under the label, `+n` beyond.
  - Stand-in (补位): small「替」mark.
  - Label: `shortName` or the first 2 characters of `name`, heading font 800.
  - Position changes animate (`transform 250ms --ease-snap`); new units scale in (200ms).
- **Interaction**: every unit is a focusable `role=button` with a full spoken label (name, tier, elite, summon, equipment, facing). Hover = `--line-3` corner brackets; focus = `--ring` brackets; selected = mint brackets. Selection is shared by board, bench and temp, persists by `uid` across frames, and drives the inspector strip (`aria-live=polite`). If the selected uid leaves the frame, the inspector says so instead of clearing silently.
- **Step highlight**: tiles in `IntentView.tiles` of the current action get a 2px signal outline + 10% fill.
- **Racks**: hand 10 / temp 5 slots keep engine indices; empty = dashed. Items show an `ITEM` micro label.
- **Shop**: level `LV n/max`, upgrade / refresh prices in hazard text; slot = tier badge, name, price hex (`.prts-hex`), sold = 45% + strikethrough + lock, frozen = signal border + snowflake; whole-shop freeze = signal「已冻结」tag.

## 5. HUD, bonds, log

- **HUD**: `ModeBadge`, `STEP n/total`, the existing `.prts-hud-pill` (回合 tier box, phase pill with swords/coffee, ♜ LP), a 3-cell readout (`SegDisplay` for round and LP; funds in hazard), boss pool `prts-segbar` with `--_fill: var(--alert)` + damage share, decision time and token in/out. LP ≤ 25% of `maxLp` (default 30) turns alert.
- **Bonds**: `BondRing` per bond, `segments = max(thresholds)` (≤ 9), `tiers = thresholds`. Sort: enabled → active → count. Active name in mint; inactive 75%; `off` 45% with「禁用」.
- **Log tabs** (`ui/tabs`): 操作流 shows every action; the current one has a mint left bar, future ones are dimmed; intents show ✓ / ✗ (+ code) / ◌; plan line with `PLAN` micro label; agent note as a muted quote. The list scrolls itself to keep the current item visible and never scrolls the page. 回合战报 shows kills/total, leaks, LP (−loss), kill-rate segbar, leak chips (alert), and per-unit DMG (mint) / TAKEN (risk) / HEAL (signal) bars normalized per column; top 8 with「展开全部」.

## 6. Playback & keyboard

| Input | Action |
|---|---|
| `Space` | Play / pause (ignored while LIVE-pinned) |
| `←` / `→` | Previous / next step (detaches from live) |
| Scrubber (`input[type=range]`) | Native arrows/Home/End; `aria-valuetext` = step, total, round |
| Round chips | Seek to the first frame of the round |

Global shortcuts are ignored when focus is inside an input, button, link, slider or tab, so native keys keep working. Shortcuts are only bound while a playable state is shown.

## 7. Motion & accessibility

- Allowed loops: route dash flow, `prts-live` pulse. Everything else is one-shot (latch, fade, scale-in). All loops carry `.prts-loop`; `prefers-reduced-motion` removes them and the unit position transition.
- Glow budget: run page = score only; match page = none.
- Contrast: alert / risk / hazard text uses `--alert-text`, `--risk`, `--hazard-text` (Archive-safe). Yellow is never a text color in light mode.
- Every chart has a text equivalent (`role=meter` / `progressbar` with values; status counts as text).

## 8. CSS additions (`globals.css`, appended block)

`.prts-spec-tile*`, `.prts-spec-route`, `.prts-spec-highlight`, `.prts-spec-unit`, `.prts-spec-unit-pos`, `.prts-spec-unit-focus`, `.prts-scrub` (range track/thumb for WebKit and Gecko), plus a reduced-motion block. Existing classes reused: `.prts-tile-thickness`, `.prts-cube-enemy/home`, `.prts-board-route-halo`, `.prts-hud-pill`, `.prts-segbar`, `.prts-hex`, `.prts-tier`, `.prts-live`, `.prts-skeleton`. No existing selector changed.

## 9. Integration contract (Phase 2)

1. **Page shells** stay server components: fetch the view model, then render `RunDetailView` (server-safe) or a small client wrapper around `MatchSpectatorView`.
2. **Live polling** lives in the wrapper: poll `/api/matches/[id]/frames?after=<lastStep>` (or SSE), append frames in step order without gaps, update `meta.access` / `meta.frameCount` / `meta.outcome`. The view re-pins automatically; flipping `access` to `REPLAY` triggers the end-of-match notice.
3. **Paging**: `onNeedMore` fires while the playhead is within 8 frames of the loaded end and `meta.frameCount > frames.length`. It may fire repeatedly; dedupe in the caller.
4. **URL sync**: `initialStep` + `onStepChange` map to `?step=`.
5. **Run auto-refresh**: while `status=running`, `router.refresh()` on an interval (e.g. 5s) in a tiny client island next to `RunDetailView` (pass it through the `actions` slot if a visible indicator is wanted).
6. **Field mapping** (engine / DB → view model):

| View field | Source |
|---|---|
| `PieceView.elite` | `pieceView().golden` |
| `PieceView.name` / `shortName` / `EquipmentView.name` | resolved server-side from game data (`named(id).nameZh`); the UI has no data tables |
| `BoardUnitView.row/col/dir` | `pieceView(p, [r, c])`; `dir` defaults to `RIGHT` (`pieceDir`) |
| `BoardTileView.deploy` | `ps.deployMap()` value (`'melee' \| 'ranged'`); terrain from the stage legend (height / road / devices) |
| `BoardGeometryView.rows/cols/routes` | The board window uses rows `[9, 12]` and columns `[0, 10]`, with coordinates mapped to the current normal or boss field. Static reference routes come from the stage’s ground paths, transformed to the current field orientation and clipped to the window. They are available with the digest disabled and contain no unrevealed wave data. |
| `hand` / `temp` | `privateView().hand` (10) / `temp` (5), `null` kept for empty slots |
| `ShopView` | `privateView().shop` (`level`, `maxLevel`, `upgradePrice`, `refreshPrice`, `frozen`, `slots[].price/sold/frozen`) |
| `BondStatusView` | `privateView().bonds` (`count`, `thresholds`, `off`) |
| `BattleReportView` | `externalAI.battleReport()` — carry the latest one forward on every frame until the next battle |
| `StepActionView` | the protocol step: submitted `intents` with per-intent result, `usage` tokens, decision latency, plan summary / note |
| `MatchMetaView.outcome` | `matches.victory` + `end_reason` (`victory → WIN`, defeat → `LOSS`, step / time cap → `TIMEOUT`, cancelled → `ABORTED`) |
| `MatchMetaView.access` | server: sandbox tier → `SANDBOX_LOCKED`; no frames and finished → `LEGACY_NO_FRAMES`; `status=active` → `LIVE`; else `REPLAY` |
| `RunMatchSummaryView.status` | `QUEUED` until the match row exists; `LIVE` while active; then outcome; engine failure → `ERROR` |
| `AgentDetailView` | `getSpectatorAgentBySlug()` → `agent` (dates ISO-formatted), `isOwner`, `standings`, `liveRuns`, `runs`, `practices` (owner-only, `matchStatus()`), plus URL-derived `suiteFilter`, `statusFilter`, `pagination` (`page`, `totalRuns`, `hasMore`, `prevHref`, `nextHref`) |
