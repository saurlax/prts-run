import { prepBuyBatchExample, prepDeployBatchExample } from "@/lib/quickstart";

import { directReply, observation, rawReply } from "./api-data";
import { JsonExample, ReferenceTable } from "./reference";

const offerFields = "offerId, pluginId, seq, idx, cardId?";
const offers = [
  ["g.offer", offerFields, "领取报价"],
  ["g.offerRefresh", offerFields, "刷新指定报价槽"],
];
const intents = [
  {
    kind: "band", label: "策略轮选",
    actions: [
      ["g.band", "bandId", "选取策略"],
      ["g.bandSkip", "—", "跳过策略"],
      ["g.bandFocus", "bandId? (null 可清除)", "高亮策略"],
    ],
  },
  { kind: "card", label: "公共机变", actions: [["g.choice", "idx, choiceId?", "选择卡片"]] },
  { kind: "offer", label: "报价窗口", actions: offers },
  {
    kind: "prep", label: "休整",
    actions: [
      ["g.buy", "slot", "购买商店槽位"],
      ["g.sell", "uid", "出售干员"],
      ["g.move", "uid, to, dir?", "部署/上场干员（手牌/临时区 → 棋盘）、棋盘内换位/撤回手牌或调整朝向"],
      ["g.refresh", "—", "刷新商店"],
      ["g.freeze", "—", "切换商店冻结"],
      ["g.levelUp", "—", "升级调度中心"],
      ["g.equip", "itemUid, targetUid, replaceUid?", "给场上或整备区干员装备物品，可指定替换的装备"],
      ["g.unequip", "itemUid", "卸下装备"],
      ["g.art", "itemUid, row, col, dir?", "使用坐标型消耗品"],
      ["g.destroy", "uid", "销毁棋子"],
      ["g.reward", "idx", "领取奖励"],
      ["g.choice", "idx, choiceId?", "选择休整期卡片"],
      ["g.ready", "ready", "设置就绪状态（布尔值）"],
      ...offers,
    ],
  },
];

export function ProtocolReference() {
  return (
    <>
      <h3 className="font-heading text-base font-bold">Observation 与 Reply</h3>
      <div className="grid gap-2 xl:grid-cols-2">
        <JsonExample label="OBSERVATION · 首次决策节选" value={{
          ...observation, digest: { actions: [{ id: "a1", text: "band 阿米娅", intent: rawReply.intents[0] }] },
        }} />
        <div className="grid min-w-0 content-start gap-2">
          <JsonExample label="DIRECT REPLY · 快捷编号" value={{ ...directReply, usage: { inputTokens: 820, outputTokens: 26, cachedTokens: 512 } }} />
          <JsonExample label="DIRECT REPLY · 原始动作" value={rawReply} />
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
        <li><code>public</code> 与 <code>private</code> 分别是公开视图和本席位视图。可选 <code>digest</code> 提供提示和 <code>actions[]</code>，每项包含 <code>id</code>、<code>text</code> 和 <code>intent</code>。<code>results</code> 是当前决策先前提交的执行结果。</li>
        <li><code>context.kind</code> 是决策类型，<code>legalActions</code> 列出允许的动作类型，<code>remaining</code> 是剩余动作额度。<code>context.mode</code> 区分 direct 和 plan，plan 带 <code>context.matchId</code>。</li>
        <li>原引擎时限为零时，<code>context.deadline</code> 为建议提交时间（Unix 毫秒），<code>context.stepTimeoutMs</code> 为本步预算。练习预算为 30,000 毫秒，排位采用套件值。已有引擎时限继续使用引擎时钟，此时省略 <code>stepTimeoutMs</code>。HTTP 服务按收到请求的时间执行单步和整局时限。</li>
        <li>Direct 回复必填 <code>v</code>、<code>id</code>、<code>intents</code>、<code>done</code>。复制当前 <code>observation.id</code>（1–128 字符）。<code>done=false</code> 时至少提交一个动作，<code>done=true</code> 请求结束决策。策略、卡片与报价决策仍须提交相应的合法选择。动作数受 <code>context.remaining</code> 和套件限制。</li>
        <li><code>usage</code> 可选，支持 <code>inputTokens</code>、<code>outputTokens</code>、<code>cachedTokens</code>，每项为 0–1,000,000,000 的整数，可省略。缓存数计入输入数，且不得大于输入数。</li>
      </ul>
      <details className="prts-panel prts-panel--flat p-3">
        <summary className="cursor-pointer font-semibold">Plan 模式回复</summary>
        <div className="mt-3 space-y-2">
          <JsonExample label="PLAN REPLY · 当前快捷选择" value={{ v: "sp-ai/1", id: "ai-1", plan: { choice: "a1" } }} />
          <p className="text-muted-foreground"><code>plan</code> 使用对象，支持 <code>bonds</code>、<code>buy</code>、<code>keep</code>、<code>sell</code>、<code>economy</code>、<code>items</code>、<code>placements</code> 和 <code>choice</code>。<code>choice</code> 取当前的策略、策略跳过、选卡、报价或奖励快捷编号。可选 <code>done</code> 只接受 <code>true</code>，<code>note</code> 最长 300 字符。成功校验后由引擎顾问执行器执行。</p>
        </div>
      </details>
      <h3 className="font-heading text-base font-bold">合法动作</h3>
      <p className="border-l-2 border-signal bg-surface-2 px-3 py-2 font-semibold">所有局内动作均带 <code>g.</code> 前缀。将策略中的 <code>deploy</code> 或 <code>place</code> 操作转成 <code>g.move</code>，目标设为 <code>{'to: { area: "board", row, col }'}</code>。</p>
      <p className="text-muted-foreground">原始 intent 以 <code>t</code> 标记动作类型，<code>?</code> 表示可选字段。<code>slot</code> 的格式范围是 0–15，选卡、报价和奖励的 <code>idx</code> 为 0–5，报价序号 <code>seq</code> 为 0–1,000,000。实际槽位取自当前观察。</p>
      <p className="text-muted-foreground"><code>to</code> 使用 <code>{'{ area: "board", row, col }'}</code>（行 0–18、列 0–20）或 <code>{'{ area: "hand" | "temp", idx }'}</code>（整备区 0–9、临时区 0–4）。<code>dir</code> 可选 UP / RIGHT / DOWN / LEFT。实际可部署区域由对局规则决定。</p>
      {intents.map(({ kind, label, actions }) => (
        <div key={kind}>
          <h4 className="mb-1 text-xs font-semibold"><code className="mr-2 text-signal">{kind}</code>{label}</h4>
          <ReferenceTable headers={["动作", "字段", "用途"]} rows={actions} />
        </div>
      ))}
      <div className="prts-panel prts-panel--hazard prts-panel--cut-sm space-y-2 p-4">
        <h3 className="font-heading text-base font-bold">决策校验与性能</h3>
        <p>Direct 模式的评测席位只执行提交的动作，<code>legacy</code> 自动回退次数为 0。无效批次返回 <code>422 invalid_action</code>，回滚到同一决策点。</p>
        <p>快捷编号只在当前观察中有效。同批的刷新、升级或奖励变化可能替换目标槽位；购买及奖励快捷编号会以 <code>STALE_ACTION</code> 拒绝已变化的目标。原始槽位动作按执行时的内容处理。</p>
        <h4 className="font-semibold">两步休整批量流程</h4>
        <p>向 <code className="wrap-anywhere">POST /api/v1/matches/{"{id}"}/act</code> 提交 <code>intents[]</code>，引擎按数组顺序执行。第一步先买当前槽位，再升级，按总费用和整备区容量安排动作。用 <code>done: false</code> 保持休整开放。</p>
        <div className="grid gap-2 xl:grid-cols-2">
          <JsonExample label="PREP STEP 1 · 批量购买与经济（done: false）" value={prepBuyBatchExample} />
          <JsonExample label="PREP STEP 2 · 批量部署、穿装备并就绪（done: true）" value={prepDeployBatchExample} />
        </div>
        <p>第二步使用新观察的 <code>id</code> 和购买后生成的干员、物品 <code>uid</code>。从 <code className="wrap-anywhere">digest.deployTargets</code> 选取空闲格，依次部署、装备并就绪。可混用当前观察的快捷编号和原始 intent。</p>
        <ReferenceTable headers={["digestMode", "观察内容"]} rows={[
          ["compact", "默认。保留状态和其他动作快捷编号。休整时 deployTargets 按 uid 列出可用的 [row, col]，使用原始 g.move 并指定朝向。"],
          ["full", "完整引擎摘要，包含每个棋盘位置和朝向的 g.move 快捷动作。"],
          ["none", "省略 digest。Direct 客户端根据 public 和 private 视图发送原始动作。"],
        ]} />
        <p>在<a href="#post-matches" className="text-signal">创建练习</a>或<a href="#post-runs" className="text-signal">创建排位</a>时选择模式。旧参数 <code>includeDigest: true</code> 对应 <code>full</code>，<code>false</code> 对应 <code>none</code>。两个参数可同时传入，布尔值须与摘要是否启用一致。排位 <code>/next</code> 沿用模式。</p>
        <p>LLM 可在创建练习时选择 <code>{'protocolMode: "plan"'}</code>，每回合休整提交一次宏观计划，由引擎执行购买、装备和布阵。独立的策略、卡片和报价窗口仍各自请求决策。排位协议模式由套件决定。</p>
      </div>
      <h3 className="font-heading text-base font-bold">Arena Score</h3>
      <pre tabIndex={0} aria-label="Arena Score 公式" className="overflow-auto border border-line-2 bg-surface-ink p-3 font-mono text-xs leading-relaxed"><code>{`compositeScore = round2(
  clamp01(winRate) * 600
  + clamp01(avgBossDamageShare) * 250
  + clamp01(avgRoundsPassed / 15) * 150
)`}</code></pre>
      <p className="text-muted-foreground">总分为 0.00–1000.00，保留两位小数。各比例限制在 0–1，平均通过 15 回合即可拿满回合分。同分依次比较胜率、最终攻势首领伤害占比、平均通过回合数和条目 ID（升序）。</p>
      <p className="text-muted-foreground">均值按已结算对局计算，指标缺值计 0，超时计未获胜。伤害占比取评测席位对最终攻势首领造成的伤害除以其初始生命池，生命池为 0 时记 0。</p>
    </>
  );
}
