# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Crashlens is a self-hostable error monitoring platform (a smaller Sentry plus LogRocket; working
name). Sev is building it to learn SDK design, high-volume ingestion, background workers, multi-tenant
SaaS and a data-heavy React dashboard. The GitHub repository is public.

- Design: `docs/PROJECT_PLAN.md`. Phases, current phase and decisions: `docs/ROADMAP.md`.
- Design decisions per feature: `docs/superpowers/specs/`.

## Rules

- **Do not add, remove or upgrade any npm package without asking first.**
- **Commit or push only when Sev asks for it.**
- Do not change the Express/Node setup without being asked.
- Don't start building ahead of the agreed task; Sev decides how each step is worked on.
- No comments in code or config files. The `// @desc` / `// @route` lines on controllers are Sev's.
- When a roadmap item lands or a decision is made, update `docs/ROADMAP.md` (tick the box, fill in the
  decision and reason). Keep the layout section below and "What works today" in `README.md` true.

## Daily builder

A scheduled task runs `.claude/agents/daily-builder.md` every day at 09:00. That agent may write
application code and build the next roadmap item unattended (Sev's decision, 2026-12-28); its reports
are in `docs/daily/`. It never commits, so check the newest report and `git status` before starting.
Other sessions follow the rules in this file.

## Working with Sev (build and learn)

Sev is learning while building, with Rusty (desktop robot, `../rusty-companion`) reading replies aloud
through the build-and-learn skill. When that mode is on: after building something, explain what was
done in plain words, why, and the one idea worth remembering, using the real file and function names.
Prefer small steps Sev can follow over large drops of code.

## Commands

Run from the repo root. The apps need the Docker services; typecheck, tests and build do not.

```
docker compose up -d --wait               # Postgres :5432, Redis :6379, Mailpit :1025/:8025
pnpm dev                                  # api :8000, ingest :8001, worker, dashboard :3000, demo-app :3100
pnpm --filter @crashlens/api dev          # one app only
pnpm typecheck
pnpm test                                 # node:test, in shared and sdk-browser
node --test packages/shared/test/event.test.ts                              # one test file
node --test --test-name-pattern=batch packages/shared/test/event.test.ts    # tests by name
pnpm build                                # sdk-browser, dashboard, demo-app
pnpm --filter @crashlens/db db:generate   # after a fresh clone or a schema edit
pnpm --filter @crashlens/db db:migrate    # create and apply a migration
pnpm --filter @crashlens/db db:seed
pnpm --filter @crashlens/db db:studio
```

There is no linter. A hook formats dashboard `.tsx` files with Prettier after edits. CI
(`.github/workflows/ci.yml`) runs db:generate, typecheck, test and build. If port 3000 is taken (Sev's
portfolio often uses it), Vite moves to 3001. A safety hook on Sev's machine may hold `prisma migrate`;
ask Sev rather than working around it.

## Architecture

Two paths share one Postgres database:

```
demo-app -> sdk-browser -> ingest -> Redis Stream -> worker -> Postgres (events)
dashboard -> api -> Postgres (users, orgs, projects), sessions in Redis
```

- **Event contract:** `packages/shared/src/schemas/event.ts` is the only definition of an event. The
  SDK imports its types, plus runtime values from `@crashlens/shared/limits`, which must stay free of
  zod so zod never reaches the SDK bundle. Stream and group names are in `src/queue.ts`.
- **SDK transport:** bodies go as `text/plain` with the key in the query string, because `sendBeacon`
  cannot set headers and this avoids a CORS preflight. The SDK must never throw into the host app.
- **Ingest** only checks the key (cached in Redis for 60 seconds), reserves rate and quota in one Lua
  script, queues and answers `202`. It creates the event id, which is what makes worker retries
  idempotent. Heavy work goes in the worker.
- **Worker** acknowledges an entry only after the row is written. Failures stay pending and are
  retried; after 5 deliveries they move to `events:dead`. It checks that Postgres is reachable before
  reading, so an outage does not use up those retries.
- **Events before grouping:** `events.issue_id` is empty until phase 3 fills it; `project_id` is
  always set.
- **Multi-tenancy:** every api query is scoped to the caller's organization. `requireRole(minimum)`
  loads the membership into `res.locals.membership` and answers 404 to outsiders. Role changes run in
  serializable transactions so an organization always keeps an owner.
- Replay chunks and source maps will go to object storage; Postgres will store only their keys.

## Project layout

`apps/` holds things that run; `packages/` holds code that is only imported.

```
apps/api              dashboard backend: routes/ -> controllers/, middleware/, lib/
apps/dashboard        React + Vite, proxies /api to :8000; api.ts is the fetch helper
apps/ingest           POST /v1/events?key=
apps/worker           lib/consumer.ts is the read/retry loop, lib/storeEvent.ts the write
packages/db           Prisma schema, migrations, seed; exports `prisma` and the generated types
packages/shared       zod schemas, limits, queue names
packages/sdk-browser  client.ts wires capture, breadcrumbs and transport; built with tsup
demo-app              shop that breaks on purpose, uses the SDK source directly
docs                  plan, roadmap, daily reports, specs, images for the README
```

## Conventions

- **Node 24 runs `.ts` directly**; only `sdk-browser` has a library build, because it will be
  published. Relative imports end in `.ts`, type-only imports use `import type`, and only erasable
  syntax is allowed (no `enum`, `namespace` or constructor parameter properties).
- Routes stay thin; logic goes in `controllers/<resource>Controller.ts`.
- Errors: `next(httpError(status, message))`. `errorHandler.ts` sends `{ msg }` and hides 5xx details.
- Config comes from the root `.env`. Document new variables in `.env.example`.
- The dashboard calls the API with relative URLs (`/api/...`).
- Packages planned but not approved yet: BullMQ, an S3 client, Pino, TanStack Query + Router,
  Tailwind, Recharts, rrweb, Vitest, Supertest, Playwright, Stripe.
