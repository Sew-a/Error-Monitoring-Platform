# Crashlens

A self-hostable error monitoring SaaS: catches frontend errors, groups them into issues, and replays
the user session that led to each crash (a smaller Sentry plus LogRocket). "Crashlens" is a working
name. Sev is building it to learn SDK design, high-volume ingestion, background workers,
multi-tenant SaaS and a data-heavy React dashboard. Local project.

- Full design (architecture, event lifecycle, data model, tech stack): `docs/PROJECT_PLAN.md`
- Phases, checklists, current phase and open decisions: `docs/ROADMAP.md`

**Status:** phases 0, 1 and 2 are done. A crash in `demo-app/` travels through `packages/sdk-browser`,
`apps/ingest`, a Redis Stream and `apps/worker` into Postgres. Next is phase 3 (grouping and the issue
screens). `packages/ui` is deferred until a second app needs shared components.

## Rules

- **Do not add, remove or upgrade any npm package without asking first.**
- **Do not commit or push anything.** This is a local project for now.
- Do not change the Express/Node setup without being asked.
- Don't start building ahead of the agreed task; Sev decides how each step is worked on.
- When a roadmap item lands or an open decision is made, update `docs/ROADMAP.md` (tick the box,
  fill the decision and reason). Keep this file's layout section true to the repo.

## Daily builder

A scheduled task runs `.claude/agents/daily-builder.md` every day at 09:00. That agent may write
application code and build the next roadmap item unattended (Sev's decision, 2026-12-28); its
reports are in `docs/daily/`. Other sessions still follow the rules above and below.

## Working with Sev (build and learn)

Sev is learning while building, with Rusty (desktop robot, `../rusty-companion`) reading replies
aloud through the build-and-learn skill. When that mode is on: after building something, explain
what was done in plain words, why, and the one idea worth remembering, using the real file and
function names. Prefer small steps Sev can follow over large drops of code.

## Current stack

| Layer    | Technology                                               |
| -------- | -------------------------------------------------------- |
| Monorepo | pnpm 12 workspaces + Turborepo 2                         |
| Frontend | React 19 + TypeScript, bundled with Vite (`apps/dashboard`) |
| Backend  | Node.js 24 + Express 5, ESM, TypeScript run directly (`apps/api`, `apps/ingest`, `apps/worker`) |
| Database | PostgreSQL 18 (Docker) + Prisma 7 (`packages/db`)        |
| Queue    | Redis 8 Streams (node-redis)                             |
| SDK      | TypeScript, built with tsup (`packages/sdk-browser`)     |
| Tests    | `node:test`                                              |

Planned additions from the project plan (each still needs Sev's OK before installing): BullMQ, MinIO,
Pino, TanStack Query + Router, Tailwind, Recharts, rrweb, Vitest, Supertest, Playwright, Stripe.
Docker is installed; local services run from `docker-compose.yml`.

## Project layout (current)

`apps/` holds things that run; `packages/` (from phase 1) holds code that is only imported.

```
package.json          root: turbo scripts (dev, build, typecheck, test); dev tools turbo, typescript, prettier
.claude/              agents/daily-builder.md; Claude Code hooks (settings.json + hooks/): Prettier on dashboard .tsx after edits, status notes after compaction
pnpm-workspace.yaml   workspace folders; allowBuilds lists packages allowed to run install scripts
turbo.json            task pipeline (dev is persistent and uncached)
tsconfig.base.json    shared strict compiler options; every app's tsconfig extends it
docker-compose.yml    local services: Postgres :5432, Redis :6379, Mailpit :1025/:8025
.env / .env.example   PORT, INGEST_PORT, DATABASE_URL, SESSION_SECRET, REDIS_URL, SMTP_*; the apps load ../../.env
apps/
  api/                backend (Express), package @crashlens/api
    src/server.ts     connects Redis, then calls app.listen()
    src/app.ts        builds the Express app (separate so tests can import it)
    src/routes/       thin routers: URL -> controller (health.ts, auth.ts, orgs.ts)
    src/controllers/  request handlers (healthController.ts, authController.ts, orgController.ts, memberController.ts, projectController.ts)
    src/middleware/   logger.ts, notFound.ts, errorHandler.ts, session.ts (Redis sessions), requireAuth.ts, requireRole.ts (org membership + minimum role), httpError.ts (HttpError type and httpError() helper)
    src/lib/          shared setup and helpers (redis.ts: the one Redis client; password.ts, startSession.ts, endSession.ts, publicKey.ts: project key generator)
  dashboard/          frontend (React + Vite), package @crashlens/dashboard
    index.html, vite.config.ts (port 3000, proxies /api -> http://localhost:8000)
    src/main.tsx, src/App.tsx (session check), src/api.ts (fetch helper and response types), src/styles.css
    src/AuthScreen.tsx, Workspace.tsx (organizations), ProjectList.tsx, ProjectKey.tsx, CreateForm.tsx
  ingest/             event intake (Express, :8001), package @crashlens/ingest
    src/server.ts, app.ts, routes/events.ts (POST /v1/events?key=), controllers/eventController.ts
    src/middleware/   cors.ts, requireKey.ts, errorHandler.ts, httpError.ts
    src/lib/          projects.ts (key lookup, cached), limits.ts (rate + quota), enqueue.ts, redis.ts
  worker/             queue consumer, package @crashlens/worker
    src/worker.ts     entry and shutdown
    src/lib/          consumer.ts (read, retry, dead-letter), storeEvent.ts, redis.ts
packages/
  db/                 Prisma 7, package @crashlens/db: `import { prisma } from "@crashlens/db"`
    prisma.config.ts  CLI config: schema/migrations paths, DATABASE_URL from root .env
    prisma/schema.prisma  the ten core tables (camelCase in code, snake_case in Postgres)
    prisma/seed.ts    dev data: one user, org (owner membership) and project
    src/index.ts      creates the PrismaClient with the pg adapter; re-exports generated types
    src/generated/    output of `prisma generate` (gitignored; regenerate after schema edits)
  shared/             zod 4 schemas + inferred types, package @crashlens/shared (src/index.ts)
    src/schemas/event.ts  the crash event shape; src/limits.ts and src/queue.ts have no zod
  sdk-browser/        browser SDK, package @crashlens/sdk-browser: init, captureException, flush, close
    src/client.ts     listeners and capture; breadcrumbs.ts, transport.ts, errors.ts, context.ts
demo-app/             deliberately broken React shop wired to the SDK (:3100)
docs/                 PROJECT_PLAN.md, ROADMAP.md, daily/ (daily builder reports), superpowers/ (specs and plans)
```

## Commands

Run from the repo root.

```
docker compose up -d              # start Postgres, Redis, Mailpit (Docker Desktop must be running)
docker compose down               # stop them (add -v to also delete their data)
pnpm dev                          # api :8000, ingest :8001, worker, dashboard :3000, demo-app :3100
pnpm test                         # node:test in shared and sdk-browser (no Docker needed)
pnpm typecheck                    # tsc in every workspace
pnpm build                        # build every workspace (dashboard -> apps/dashboard/dist)
pnpm --filter @crashlens/api dev  # run one app only
pnpm --filter @crashlens/db db:generate   # regenerate the Prisma client after editing the schema
pnpm --filter @crashlens/db db:migrate    # create + apply a migration from schema changes
pnpm --filter @crashlens/db db:seed       # fill the database with dev data (prisma/seed.ts)
pnpm --filter @crashlens/db db:studio     # browse the data in the browser
pnpm --filter <pkg> add <dep>     # add a dependency to one workspace (ask Sev first)
```

If port 3000 is taken (Sev's portfolio often runs there), Vite moves to 3001.

## Conventions

### Backend
- Routes stay thin: `router.get("/", getHealth)`. Logic goes in `controllers/<resource>Controller.ts`.
- Errors: call `next(httpError(status, message))` (`middleware/httpError.ts`). `errorHandler.ts` sends `{ msg }` with that status; 5xx responses hide the message and log the stack.
- **TypeScript on Node (ROADMAP #2):** Node 24 runs `.ts` files directly (type stripping), and there is no build step for the apps. Only `packages/sdk-browser` will get one (tsup), because it is published. This means:
  - Relative imports use the real file extension: `import x from "./logger.ts"`.
  - Only use syntax that can be erased: no `enum`, no `namespace`, no constructor parameter properties. Use union types or `as const` objects instead. `erasableSyntaxOnly` in tsconfig enforces this.
  - Use `import type { ... }` for type-only imports (`verbatimModuleSyntax`).
- Config comes from the root `.env` (loaded by `--env-file-if-exists`). Never commit `.env`; document new variables in `.env.example`.

### Frontend
- Function components and hooks, `.tsx` for components.
- Call the API with relative URLs (`/api/...`). Vite proxies them to Express in dev.

### Architecture principles (from the plan)
- Ingest only validates, queues and returns `202`; all heavy work goes in the worker.
- One Prisma schema shared by api and worker; event/issue shapes defined once as zod schemas in `shared`.
- Replay chunks and source maps go to object storage; Postgres stores only their keys.
- Every query in api is scoped to the caller's organization (multi-tenant).

### Database
- PostgreSQL with Prisma (decision #4). The schema lives in `packages/db`; installing the packages still needs Sev's OK at that step.
