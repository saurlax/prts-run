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
      ["g.move", "uid, to, dir?", "移动棋子或调整朝向"],
      ["g.refresh", "—", "刷新商店"],
      ["g.freeze", "—", "切换商店冻结"],
      ["g.levelUp", "—", "升级调度中心"],
      ["g.equip", "itemUid, targetUid, replaceUid?", "装备物品，可指定替换的装备"],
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
        <li><code>context.kind</code> 是决策类型，<code>legalActions</code> 列出允许的动作类型，<code>remaining</code> 是剩余动作额度。<code>deadline</code> 是引擎时钟字段，HTTP 客户端按套件或练习时限提交。<code>context.mode</code> 区分 direct 和 plan；plan 带 <code>context.matchId</code>，<code>gameVersion</code> 随引擎版本视图提供。</li>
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
        <p>使用原始动作的 C / RL 客户端可在创建时设置 <code>includeDigest: false</code>，减少响应体和 JSON 解析开销。依赖快捷编号的示例需保留 digest。</p>
      </div>
      <h3 className="font-heading text-base font-bold">排行榜复合分数</h3>
      <pre tabIndex={0} aria-label="复合分数公式" className="overflow-auto border border-line-2 bg-surface-ink p-3 font-mono text-xs leading-relaxed"><code>{`compositeScore =
  Math.round(winRate * 1_000_000) * 10_001_000
  + Math.round(clamp(avgBossDamageShare, 0, 1) * 10_000) * 1_000
  + clamp(Math.round(avgRoundsPassed * 10), 0, 999)`}</code></pre>
      <p className="text-muted-foreground">按胜率、最终攻势首领伤害占比、通过回合数依次排序。均值按已结算对局计算，指标缺值计 0，超时计未获胜。伤害占比取评测席位对最终攻势首领造成的伤害除以其初始生命池，生命池为 0 时记 0。</p>
    </>
  );
}
