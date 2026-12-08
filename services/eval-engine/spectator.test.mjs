import assert from 'node:assert/strict';
import test from 'node:test';

import { getData } from '../../engine/stronghold-protocol/server/data.js';
import { DEFAULT_VERSION, officialModeId } from '../../engine/stronghold-protocol/shared/versions.js';
import { extractSpectatorFrame, settleSpectatorFrame } from '../../src/lib/match-frames.ts';
import { getSpectatorCatalog } from '../../src/lib/spectator-catalog.ts';
import { toSpectatorFrameViews } from '../../src/lib/spectator-view.ts';
import { Session } from './session.mjs';

test('instant combat supplies battle reports and a final board with digest disabled', async t => {
  const data = getData();
  const mode = 'solo';
  const difficulty = 'NORMAL';
  const session = new Session('test-match', {
    gameVersion: DEFAULT_VERSION, mode, difficulty, modeId: officialModeId(data.config, mode, difficulty),
    seed: 8675309, protocolMode: 'direct', digestMode: 'none', maxIntents: 64, stepTimeoutMs: 30_000,
  }, data, 'test-engine');
  t.after(() => session.dispose());

  let response = await session.start();
  const stageId = response.observation.public.stageId;
  const { catalog, boardLayout } = await getSpectatorCatalog(DEFAULT_VERSION, mode, difficulty, stageId);
  const layouts = new Map([[stageId, boardLayout]]);
  let sawBattle = false;
  let sawCrossRoundReady = false;
  let lastReply;
  let step = 0;
  for (; !response.done && step < 60; step++) {
    assert.equal('digest' in response.observation, false);
    const frame = extractSpectatorFrame(response.observation, { step, timestamp: new Date(0) }, response.spectator);
    assert.ok(frame.stageId);
    assert.ok(frame.maxLp > 0);
    sawBattle ||= frame.lastBattle?.total > 0;
    const { id, context: { kind, round, phase } } = response.observation;
    const shortcut = kind === 'prep'
      ? session.observation.digest.actions.find(action => action.intent.t === 'g.ready')
      : session.observation.digest.actions[0];
    assert.ok(shortcut, `Missing action for ${kind}`);
    lastReply = { v: 'sp-ai/1', id, intents: [shortcut.id], done: true };
    response = await session.act(lastReply);
    const applied = response.spectator.appliedAction;
    assert.deepEqual([applied.decisionRound, applied.decisionPhase, applied.decisionKind],
      [round, phase, kind]);
    assert.equal(applied.intents[0].t, shortcut.intent.t);
    if (kind === 'prep' && !response.done && response.observation.context.round !== round) {
      const captured = extractSpectatorFrame(response.observation, { step: step + 1, timestamp: new Date(0), reply: lastReply }, response.spectator);
      const [view] = toSpectatorFrameViews([captured], catalog, layouts);
      assert.equal(view.action.round, round);
      assert.equal(view.action.intents[0].label, '准备');
      assert.ok(view.geometry.routes.length, 'Static routes work without an observation digest');
      sawCrossRoundReady = true;
    }
  }
  assert.equal(sawBattle, true);
  assert.equal(sawCrossRoundReady, true);
  assert.equal(response.done, true);
  assert.equal(response.spectator.public.phase, 'RESULT');
  const context = { round: response.summary.round, phase: 'RESULT', kind: 'result' };
  const input = { step, timestamp: new Date(0), reply: lastReply };
  const snapshot = extractSpectatorFrame({ ...response.spectator, context }, input, response.spectator);
  const final = settleSpectatorFrame(snapshot, input, response);
  assert.equal(final.lastBattle?.round, response.summary.round);
  assert.equal(final.lp, response.metrics.finalLP);
  assert.equal(final.result.metrics.leaksTotal, response.metrics.leaksTotal);
  const [settledView] = toSpectatorFrameViews([final], catalog, layouts);
  assert.equal(settledView.phase, 'RESULT');
  assert.equal(settledView.action.phase, 'PREP');
  assert.equal(settledView.action.round, response.spectator.appliedAction.decisionRound);
  assert.equal(settledView.action.intents[0].label, '准备');
  assert.doesNotMatch(JSON.stringify(final), /seed|8675309/i);
});
