import { execFileSync, fork } from 'node:child_process';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { DEFAULT_VERSION, LOBBY_DEFAULT_VERSION, VERSIONS } from '../../engine/stronghold-protocol/shared/versions.js';
import { EngineError, integerEnv, missingSession, upstream } from './protocol.mjs';

const engineCommit = '8c3c6696019b86a3c2340ff0382a557762913ea2';
const source = fileURLToPath(upstream);
if (existsSync(new URL('.git', upstream)) && execFileSync('git', ['rev-parse', 'HEAD'], { cwd: source, encoding: 'utf8' }).trim() !== engineCommit) {
  throw new Error('Stronghold-Protocol checkout does not match the service pin');
}

const port = integerEnv('EVAL_ENGINE_PORT', 8787, 1, 65535);
const ttl = integerEnv('EVAL_ENGINE_IDLE_MS', 300_000, 1000, 86_400_000);
const maxSessions = integerEnv('EVAL_ENGINE_MAX_SESSIONS', 256, 1, 10_000);
const host = process.env.EVAL_ENGINE_HOST || '127.0.0.1';
const secret = Buffer.from(process.env.EVAL_ENGINE_SECRET || '');
const versions = VERSIONS.filter(version => existsSync(new URL(`data/${version.dir}config.json`, upstream)));
const workerEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(path|systemroot|windir|temp|tmp|ld_library_path)$/i.test(key)));
const workers = new Map();
const sessions = new Map();
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const unavailable = () => new EngineError(503, 'engine_unavailable', 'The version worker is unavailable.');

function workerFor(version) {
  if (!versions.some(entry => entry.id === version)) throw new EngineError(404, 'unknown_version', 'Game version not found.');
  const existing = workers.get(version);
  if (existing) return existing;
  const child = fork(new URL('./worker.mjs', import.meta.url), ['--version', version], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'], execArgv: [], env: workerEnv,
  });
  const pending = new Map();
  const worker = { child, ready: false, send(operation, sessionId, input) {
    return new Promise((resolve, reject) => {
      const requestId = randomUUID();
      const timer = setTimeout(() => { child.kill(); reject(unavailable()); }, 20_000);
      pending.set(requestId, { resolve, reject, timer });
      child.send({ requestId, operation, sessionId, input, engineCommit }, error => {
        if (error) { clearTimeout(timer); pending.delete(requestId); reject(unavailable()); }
      });
    });
  } };
  workers.set(version, worker);
  child.on('message', message => {
    if (message.ready) { worker.ready = true; return; }
    const request = pending.get(message.requestId);
    if (!request) return;
    clearTimeout(request.timer);
    pending.delete(message.requestId);
    request.resolve(message);
  });
  const close = () => {
    if (workers.get(version) === worker) workers.delete(version);
    for (const [id, session] of sessions) if (session.worker === worker) sessions.delete(id);
    for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(unavailable()); }
    pending.clear();
  };
  child.once('error', close);
  child.once('exit', close);
  return worker;
}

async function readJson(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 65_536) {
      request.resume();
      throw new EngineError(413, 'body_too_large', 'JSON body exceeds 65536 bytes.');
    }
    chunks.push(chunk);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new EngineError(400, 'invalid_json', 'Expected a JSON object.');
}

function authenticate(request) {
  if (!secret.length) return;
  const authorization = request.headers.authorization;
  const provided = authorization?.startsWith('Bearer ') ? authorization.slice(7) : request.headers['x-eval-engine-secret'];
  const token = Buffer.from(typeof provided === 'string' ? provided : '');
  if (secret.length !== token.length || !timingSafeEqual(secret, token)) {
    throw new EngineError(401, 'unauthorized', 'An engine secret is required.');
  }
}

async function route(request) {
  const { pathname, searchParams } = new URL(request.url, 'http://localhost');
  const method = request.method;
  if (method === 'GET' && pathname === '/healthz') {
    return { body: { engineCommit, activeSessions: [...sessions.values()].filter(s => s.active).length,
      workers: [...workers].filter(([, worker]) => worker.ready).map(([gameVersion, worker]) => ({ gameVersion, pid: worker.child.pid })) } };
  }
  authenticate(request);
  if (method === 'GET' && pathname === '/internal/versions') {
    return { body: { engineCommit, defaultVersion: DEFAULT_VERSION, versions } };
  }
  const knowledge = /^\/internal\/versions\/([^/]+)\/knowledge$/.exec(pathname);
  if (method === 'GET' && knowledge) {
    return workerFor(decodeURIComponent(knowledge[1])).send('knowledge', null, {
      mode: searchParams.get('mode') ?? undefined, difficulty: searchParams.get('difficulty') ?? undefined,
    });
  }
  if (method === 'POST' && pathname === '/internal/sessions') {
    const input = await readJson(request);
    const id = input.sessionId ?? randomUUID();
    if (typeof id !== 'string' || !uuid.test(id)) throw new EngineError(400, 'invalid_input', 'Expected a UUID session ID.');
    if (sessions.has(id)) throw new EngineError(409, 'session_exists', 'The session already exists.');
    if (sessions.size >= maxSessions) throw new EngineError(503, 'engine_capacity', 'The engine has reached its session limit.');
    const worker = workerFor(input.gameVersion ?? LOBBY_DEFAULT_VERSION);
    const session = { worker, active: true, busy: true, touched: Date.now() };
    sessions.set(id, session);
    try {
      const result = await worker.send('create', id, input);
      if (result.status === 200) return { ...result, status: 201 };
      sessions.delete(id);
      return result;
    } catch (error) {
      sessions.delete(id);
      throw error;
    } finally {
      session.busy = false;
      session.touched = Date.now();
    }
  }
  const path = /^\/internal\/sessions\/([^/]+)(\/act)?$/.exec(pathname);
  if (path && ((method === 'DELETE' && !path[2]) || (method === 'POST' && path[2]))) {
    const id = path[1];
    const input = method === 'POST' ? await readJson(request) : undefined;
    const session = sessions.get(id);
    if (!session) {
      if (method === 'DELETE') return { status: 204 };
      throw missingSession();
    }
    if (session.busy) throw new EngineError(409, 'session_busy', 'A decision is already being processed.');
    session.busy = true;
    try {
      if (method === 'DELETE') {
        await expire(id, session);
        return { status: 204 };
      }
      const result = await session.worker.send('act', id, input);
      if (result.body?.done) session.active = false;
      if (result.status === 410 || result.disposed) sessions.delete(id);
      return result;
    } finally {
      session.busy = false;
      session.touched = Date.now();
    }
  }
  throw new EngineError(404, 'not_found', 'Route not found.');
}

async function expire(id, session) {
  sessions.delete(id);
  await session.worker.send('delete', id);
}

const gc = setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (!session.busy && now - session.touched >= ttl) {
      void expire(id, session).catch(error => console.error('Session disposal failed:', error.message));
    }
  }
}, Math.min(ttl, 10_000)).unref();

const server = createServer({ requestTimeout: 30_000 }, async (request, response) => {
  let result;
  try {
    result = await route(request);
  } catch (error) {
    if (error instanceof EngineError) result = error.response();
    else if (error instanceof URIError) result = new EngineError(400, 'invalid_input', 'Invalid URL encoding.').response();
    else {
      console.error('Engine request failed:', error);
      result = unavailable().response();
    }
  }
  const { status = 200, body } = result;
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(body === undefined ? undefined : JSON.stringify(body));
});
server.listen(port, host, () => console.log(`eval-engine ${engineCommit} listening on ${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  clearInterval(gc);
  server.close();
  for (const { child } of workers.values()) child.disconnect();
});
