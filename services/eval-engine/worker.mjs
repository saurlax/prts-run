// Bootstrap the selected singleton before any Match or Battle module is loaded.
import { toolVersion } from '../../engine/stronghold-protocol/tools/versions/runtime.mjs';
import { getData } from '../../engine/stronghold-protocol/server/data.js';
import { officialModeId } from '../../engine/stronghold-protocol/shared/versions.js';
import { DIFFICULTIES } from '../../engine/stronghold-protocol/shared/constants.js';
import { knowledgePack } from '../../engine/stronghold-protocol/server/ai/knowledge.js';
import { EngineError, missingSession } from './protocol.mjs';
import { Session } from './session.mjs';

const data = getData();
const sessions = new Map();
const busy = new Set();

function modeFor(mode = 'solo', difficulty = 'NORMAL') {
  const modeId = ['solo', 'coop'].includes(mode) && DIFFICULTIES.includes(difficulty)
    ? officialModeId(data.config, mode, difficulty) : null;
  if (!modeId) throw new EngineError(400, 'unsupported_mode', 'This version does not support the requested mode and difficulty.');
  return modeId;
}

async function dispatch({ operation, sessionId, input, engineCommit }) {
  if (operation === 'knowledge') {
    return knowledgePack(data, { modeId: modeFor(input.mode, input.difficulty) });
  }
  if (busy.has(sessionId)) throw new EngineError(409, 'session_busy', 'A decision is already being processed.');
  if (operation === 'delete') {
    sessions.get(sessionId)?.dispose();
    sessions.delete(sessionId);
    return null;
  }
  busy.add(sessionId);
  try {
    if (operation === 'create') {
      const { mode = 'solo', difficulty = 'NORMAL', protocolMode = 'direct', seed,
        digestMode: requestedMode, includeDigest, maxIntents = 64, stepTimeoutMs = 30_000 } = input;
      if (!Number.isInteger(seed) || seed < -(2 ** 31) || seed > 0xffffffff ||
          !['direct', 'plan'].includes(protocolMode) ||
          (requestedMode !== undefined && !['compact', 'full', 'none'].includes(requestedMode)) ||
          (includeDigest !== undefined && (typeof includeDigest !== 'boolean' ||
            (requestedMode !== undefined && includeDigest !== (requestedMode !== 'none')))) ||
          !Number.isInteger(maxIntents) || maxIntents < 1 || maxIntents > 256 ||
          !Number.isInteger(stepTimeoutMs) || stepTimeoutMs < 1 || stepTimeoutMs > 2 ** 31 - 1) {
        throw new EngineError(400, 'invalid_input', 'Invalid session settings.');
      }
      const digestMode = requestedMode ?? (includeDigest === undefined ? 'compact' : includeDigest ? 'full' : 'none');
      const modeId = modeFor(mode, difficulty);
      const session = new Session(sessionId, { gameVersion: toolVersion, mode, difficulty, modeId, seed,
        protocolMode, digestMode, includeDigest: digestMode !== 'none', maxIntents, stepTimeoutMs }, data, engineCommit);
      sessions.set(sessionId, session);
      return await session.start();
    }
    const session = sessions.get(sessionId);
    if (!session) throw missingSession();
    return await session.act(input);
  } catch (error) {
    if (operation === 'create' || !(error instanceof EngineError) || error.status === 410) {
      sessions.get(sessionId)?.dispose();
      sessions.delete(sessionId);
    }
    throw error;
  } finally {
    busy.delete(sessionId);
  }
}

process.on('message', async message => {
  const { requestId } = message;
  try {
    process.send({ requestId, status: 200, body: await dispatch(message) });
  } catch (error) {
    if (error instanceof EngineError) {
      process.send({ requestId, ...error.response() });
    } else {
      console.error(`[${toolVersion}]`, error);
      const response = new EngineError(503, 'engine_unavailable', 'The version worker could not advance the match.');
      process.send({ requestId, ...response.response(), disposed: true });
    }
  }
});
process.on('disconnect', () => {
  for (const session of sessions.values()) session.dispose();
  process.exit(0);
});
process.send({ ready: true });
