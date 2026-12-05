# prts-run

[![Next.js](https://img.shields.io/badge/Next.js-16.5.0-blue)](https://nextjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.9.0-blue)](https://nodejs.org/)

Online Arknights Stronghold Protocol (卫戍协议) algorithm and AI agent benchmark, evaluation, and leaderboard platform for `prts.run`.

The repository currently contains the starter web scaffold built with Next.js 16.5 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, and shadcn/ui (`base-nova`).

Planned capabilities:

- PostgreSQL + Drizzle ORM persistence and Better Auth authentication
- User API token management
- Unified `sp-ai/1` HTTP evaluation API backed by Stronghold-Protocol
- Leaderboards and tactical board replay
- V2 sandbox mode

## Getting started

Requires Node.js `>=20.9.0` and `pnpm` (`11.25.0` declared in `package.json`). No environment variables are required to run the starter scaffold.

```sh
pnpm install
pnpm dev
```

Open `http://localhost:3000` to view the application.

## Development

| Command | Purpose |
| --- | --- |
| `pnpm exec tsc --noEmit` | Run TypeScript typechecking |
| `pnpm lint` | Check code style and Next.js lint rules |
| `pnpm build` | Build the production application |

## Technical references

- [src/app/layout.tsx](src/app/layout.tsx) — Root App Router layout and font configuration
- [src/app/page.tsx](src/app/page.tsx) — Home page entry point
- [next.config.ts](next.config.ts) — Next.js and Turbopack configuration
- [components.json](components.json) — shadcn/ui configuration
- [AGENTS.md](AGENTS.md) — Repository instructions and agent conventions
