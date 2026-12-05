import assert from "node:assert/strict";

export type Observation = {
  v: string;
  id: string;
  knowledgeVersion: string;
  context: { kind: string; round: number };
  digest: { actions: { id: string; intent: { t: string } }[] };
};

export type MatchState = {
  match: { id: string; status: string; currentStep: number; decisionId: string | null;
    inputTokens: number; outputTokens: number; totalDecisionMs: number };
  observation: Observation;
  done?: boolean;
  metrics?: { externalFallbacks: number; roundsPassed: number; endReason: string };
};

export async function playMatch(start: MatchState, act: (reply: unknown) => Promise<MatchState>) {
  let state = start;
  for (let step = 0; step < 200; step++) {
    const observation = state.observation;
    assert.equal(observation.v, "sp-ai/1");
    assert.equal(observation.id, state.match.decisionId);
    // Pick drafts and ready the board. The example bots cover buying and placement.
    const actions = observation.digest.actions;
    const action = observation.context.kind === "prep" ? actions.find(({ intent }) => intent.t === "g.ready") : actions[0];
    assert.ok(action, `Expected a legal action in ${observation.context.kind}`);
    state = await act({ v: "sp-ai/1", id: observation.id, intents: [action.id], done: true,
      usage: { inputTokens: 11, outputTokens: 7, cachedTokens: 2 } });
    assert.equal(state.match.currentStep, step + 1);
    if (state.done) {
      assert.equal(state.match.status, "finished");
      assert.equal(state.metrics?.externalFallbacks, 0);
      assert.equal(state.match.inputTokens, (step + 1) * 11);
      assert.equal(state.match.outputTokens, (step + 1) * 7);
      return state;
    }
  }
  assert.fail("Match did not settle within 200 decisions");
}
