# Stronghold evaluation service

Run the pinned Stronghold-Protocol engine on Node.js 22 or later. The service runs one child process per loaded game version and accepts `sp-ai/1` replies over HTTP. Next.js owns authentication, match records and ranked settlement.

## Local development

```sh
git submodule update --init --depth 1
pnpm install
pnpm engine:dev
```

Set `EVAL_ENGINE_URL=http://127.0.0.1:8787` in the Next.js environment and start `pnpm dev` in a second terminal. Both commands can read `.env.local`. The Next.js application needs its usual database and authentication settings.

## Production

Deploy this service and the initialized submodule on a separate Node.js 22+ host. Run `pnpm engine:start`, or `node services/eval-engine/server.mjs` on a host with Node.js and the checked-out source. The headless process uses Node.js built-ins and the pinned upstream checkout. It keeps live sessions in memory, so route all Next.js requests for the same environment to one supervisor. Restarting the supervisor ends its active sessions. Use `/healthz` to check the pin, active session count and loaded workers before a restart.

Expose the service through an HTTPS reverse proxy. Set `EVAL_ENGINE_SECRET` on the service and in the EdgeOne Makers server environment. Set `EVAL_ENGINE_URL` in Makers to the service's HTTPS origin. With the URL unset, Next.js returns `503 engine_unavailable` for requests that need a live engine.

| Variable | Default | Purpose |
| --- | --- | --- |
| `EVAL_ENGINE_URL` | Unset | Next.js server origin for engine requests |
| `EVAL_ENGINE_SECRET` | Unset | Shared credential for internal endpoints, sent as `Authorization: Bearer <secret>` |
| `EVAL_ENGINE_HOST` | `127.0.0.1` | Bind address for the engine service |
| `EVAL_ENGINE_PORT` | `8787` | Listen port for the engine service |
| `EVAL_ENGINE_IDLE_MS` | `300000` | Idle lifetime for active sessions and pending transition retries |
| `EVAL_ENGINE_MAX_SESSIONS` | `256` | Maximum retained sessions per supervisor |

Stronghold-Protocol is included as an unmodified git submodule under its upstream GPL-3.0-or-later license. The Next.js application communicates with the separate service through HTTP. See the [upstream source and license](https://github.com/sganggs/Stronghold-Protocol/tree/8c3c6696019b86a3c2340ff0382a557762913ea2).

## Client behavior

Create a practice match or ranked run and read its `observation`. POST replies to the match's `/act` endpoint, using `observation.id` for the current decision. A direct reply can mix shortcut IDs from the current digest and raw intents. An invalid batch returns `422 invalid_action` and leaves the same decision open. In plan mode the official advisor executor carries out accepted plans. Ranked direct evaluations use only the submitted intents for the evaluated seat.

Set `digestMode` when creating a match, run, or internal session. The default, `compact`, lists prep board targets by operator UID in `digest.deployTargets` for raw `g.move` intents and retains shortcuts for other actions. `full` includes every upstream shortcut. `none` omits the digest. Legacy `includeDigest: true` selects `full` and `includeDigest: false` selects `none` when used alone. If you send both fields, `includeDigest` must equal `digestMode !== "none"`. Ranked matches inherit the run's selected mode. Replay journals record both settings and store shortcuts in the upstream ID space.

`GET /api/v1/versions/{version}/knowledge` takes `mode` and `difficulty` query parameters, with defaults `solo` and `NORMAL`. Match these to the session to retrieve its `knowledgeVersion`. The replay endpoint returns the accepted action journal and engine pin after settlement. The stored ranked journal also records the seed for server-side reproduction. Client-visible ranked journals omit the suite seed because other runs reuse it.

Ranked metrics credit seat 0. The boss damage share uses seat 0's damage to the Final Assault leader and that leader's starting pool. The official settlement also includes the Hidden Core outcome and its contribution to the player's total boss damage.
