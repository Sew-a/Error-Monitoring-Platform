# Crashlens

A self-hostable error monitoring SaaS: catches frontend errors, groups them into issues, and replays
the user session that led to each crash (a smaller Sentry plus LogRocket). "Crashlens" is a working
name. Sev is building it to learn SDK design, high-volume ingestion, background workers,
multi-tenant SaaS and a data-heavy React dashboard. Local project.

- Full design (architecture, event lifecycle, data model, tech stack): `docs/PROJECT_PLAN.md`
- Phases, checklists, current phase and open decisions: `docs/ROADMAP.md`

**Status:** phase 0. The folder still holds the starter Express + React app described below;
nothing from the plan is built yet. The target is a pnpm + Turborepo monorepo (`apps/dashboard`,
`apps/api`, `apps/ingest`, `apps/worker`, `packages/sdk-browser|shared|db`, `demo-app/`).
Decided (ROADMAP #1): move now with pnpm + Turborepo, creating each folder only when its phase
starts; `packages/ui` is deferred. The move itself has not happened yet.

## Rules

- **Do not add, remove or upgrade any npm package without asking first.**
- **Do not commit or push anything.** This is a local project for now.
- Do not change the Express/Node setup without being asked.
- Don't start building ahead of the agreed task; Sev decides how each step is worked on.
- When a roadmap item lands or an open decision is made, update `docs/ROADMAP.md` (tick the box,
  fill the decision and reason). Keep this file's layout section true to the repo.

## Working with Sev (build and learn)

Sev is learning while building, with Rusty (desktop robot, `../rusty-companion`) reading replies
aloud through the build-and-learn skill. When that mode is on: after building something, explain
what was done in plain words, why, and the one idea worth remembering, using the real file and
function names. Prefer small steps Sev can follow over large drops of code.

## Current stack

| Layer    | Technology                                               |
| -------- | -------------------------------------------------------- |
| Frontend | React 19 + TypeScript, bundled with Vite (`client/`)     |
| Backend  | Node.js 24 + Express 5, ESM (`"type": "module"`)          |
| Language | TypeScript on both sides (existing `.js` files are being migrated) |
| Database | PostgreSQL (planned, not integrated yet)                 |

Planned additions from the project plan (each still needs Sev's OK before installing): pnpm +
Turborepo, Prisma, Redis + BullMQ, MinIO, zod, Pino, TanStack Query + Router, Tailwind, Recharts,
rrweb, tsup, Vitest, Supertest, Playwright, Stripe. Docker is installed; pnpm is not.

## Project layout (current)

```
server.js             Express entry point (mounts middleware + routes)
routes/               Express routers: map URLs to controller functions only
controllers/          Request handlers (business logic for each route)
middleware/           logger.js, notFound.js, error.js (error.js ignores err.status: known bug)
client/               React frontend (Vite root)
  src/main.tsx        React entry
  src/App.tsx
public/               Old static HTML pages (not served at the moment)
docs/                 PROJECT_PLAN.md, ROADMAP.md
vite.config.ts        Vite config; proxies /api -> http://localhost:8000
tsconfig.json         Backend type checking
client/tsconfig.json  Frontend type checking
```

The `posts` route and controller are starter samples, not part of Crashlens.

## Commands

```
npm run dev            # backend with --watch and .env (port 8000)
npm run dev:client     # frontend dev server (port 3000, proxies /api)
npm run build:client   # production build to dist/client
npm run typecheck      # tsc for backend + frontend
npm start              # backend without watch
```

## Conventions

### Backend
- Routes stay thin: `router.get("/", getPosts)`. Logic goes in `controllers/<resource>Controller`.
- Errors: create an `Error`, set `error.status`, and call `next(error)`. The error middleware sends the response.
- **TypeScript on Node:** Node 24 runs `.ts` files directly (type stripping), and there is no build step for the server. This means:
  - Relative imports use the real file extension: `import x from "./logger.ts"` (and `.js` for files that are still JS).
  - Only use syntax that can be erased: no `enum`, no `namespace`, no constructor parameter properties. Use union types or `as const` objects instead. `erasableSyntaxOnly` in tsconfig enforces this.
  - Use `import type { ... }` for type-only imports (`verbatimModuleSyntax`).
- When converting a file from `.js` to `.ts`, update every import that points to it.
- Config comes from `.env` (loaded by `--env-file`). Never commit `.env`.

### Frontend
- Function components and hooks, `.tsx` for components.
- Call the API with relative URLs (`/api/...`). Vite proxies them to Express in dev.

### Architecture principles (from the plan)
- Ingest only validates, queues and returns `202`; all heavy work goes in the worker.
- One Prisma schema shared by api and worker; event/issue shapes defined once as zod schemas in `shared`.
- Replay chunks and source maps go to object storage; Postgres stores only their keys.
- Every query in api is scoped to the caller's organization (multi-tenant).

### Database (planned)
- PostgreSQL. The plan picks Prisma, but confirm with Sev before adding it (open decision #4).
