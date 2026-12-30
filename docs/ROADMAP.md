# Crashlens: roadmap

A usable error tracker by week 7, SaaS-ready by week 11. Week counts assume part-time work and are
a starting estimate. Each phase ends with something demoable: the **done-when** gate.

Tick boxes as work lands. Full design: [PROJECT_PLAN.md](PROJECT_PLAN.md).

**Current phase:** 3. Phases 1 and 2 are done and checked on the Docker services (2026-12-30).

---

## Phase 0: Starting point (where the repo is today)

The folder holds a small Express 5 + React 19 + Vite app (flat npm layout, a sample `posts` route,
logger / notFound / error middleware, no database). It becomes Crashlens.

- [x] Project plan and roadmap written (`docs/`)
- [x] Decide the open questions below that block Phase 1
- [x] Move to the monorepo layout (pnpm + Turborepo; `apps/api` + `apps/dashboard`, samples deleted)

## Phase 1: Foundation (weeks 1–2)

Monorepo, Docker Compose, Prisma schema. Auth, orgs, roles, projects, API keys.

- [x] pnpm workspaces + Turborepo, shared `tsconfig` (done with the phase 0 move)
- [x] `docker-compose.yml`: Postgres, Redis, Mailpit (object storage moved to phase 3; the `minio/minio` image is no longer on Docker Hub)
- [x] `packages/db`: Prisma schema for the ten core tables, first migration, seed data (Prisma 7.10.1, pg adapter)
- [x] `packages/shared`: first zod schemas (user, org, project)
- [x] `apps/api`: sign up / log in / log out, current-user endpoint
- [x] Organizations + memberships with roles (owner, admin, member), RBAC middleware (run on Docker Postgres 18 and Redis, including the two-owners race, 2026-12-30)
- [x] Projects with a generated `public_key` (API key) (run on the Docker services 2026-12-30)
- [x] `apps/dashboard`: login page, org + project creation, show the key (tried in the browser on the Docker services 2026-12-30)

**Done when:** I can log in, create a project, and get a key.

## Phase 2: Capture + ingest (weeks 3–4)

SDK catches errors; ingest, queue and worker. Demo app sends real crashes.

- [x] `packages/sdk-browser`: `init({ key, release })`, `window` `error` and `unhandledrejection` listeners
- [x] Breadcrumbs (clicks, fetch/XHR, console) and browser context
- [x] Batching + sending (fetch, `navigator.sendBeacon` on page unload)
- [x] `packages/shared`: event schema shared by SDK, ingest and worker
- [x] `apps/ingest`: validate key, check quota, push to Redis Stream, return `202`
- [x] Rate limiting per project key
- [x] `apps/worker`: consume the queue, store raw events in Postgres
- [x] `demo-app/`: a deliberately buggy React app wired to the SDK

**Done when:** a demo crash lands in the database.

## Phase 3: Issues dashboard (weeks 5–7) ⭐ first usable product

Fingerprinting, issue list and detail page. Source map upload, readable stack traces.
Sev approved the daily builder starting this phase (2026-12-31); packages still need an OK first.

- [ ] Fingerprint from top frames + error type; upsert `issues`, bump counts / `last_seen`
- [ ] Idempotent processing and retries in the worker
- [ ] Add S3-compatible object storage to `docker-compose.yml` (pick an image that is still published)
- [ ] Releases + source map upload endpoint (stored in MinIO)
- [ ] Symbolication: minified frames → original file, line, function
- [ ] API: paginated, filterable issue list; issue detail with recent events
- [ ] Dashboard: issue list (URL state, virtualized), issue detail, stack trace code view
- [ ] Resolve / ignore / assign issue status
- [ ] Event volume chart per issue (Recharts)

**Done when:** real, readable stack traces show in the UI.

## Phase 4: Replay + alerts (weeks 8–9)

- [ ] SDK records with rrweb; chunked, compressed upload to object storage
- [ ] `replays` table linked to events
- [ ] Replay player on the issue page (rrweb-player)
- [ ] Alert rules: new issue, regression, spike
- [ ] Channels: email (Mailpit locally), Slack, generic webhook

**Done when:** I can watch the replay of a real crash.

## Phase 5: SaaS + launch (weeks 10–11)

- [ ] Stripe plans, checkout, subscription webhooks
- [ ] Quotas enforced in ingest from the org's plan
- [ ] Monthly partitions for `events`, retention cleanup job
- [x] GitHub Actions CI (typecheck, tests, build) (added early, 2026-12-31)
- [ ] Deploy (Railway or Fly.io) with a public live demo
- [ ] Publish `sdk-browser` to npm

**Done when:** the live demo is online and the SDK is on npm.

---

## Open decisions

Record the answer and the reason here when each one is made.

| # | Question | Notes | Decision |
| --- | --- | --- | --- |
| 1 | Restructure into the monorepo now, or start flat and split later? | Plan says pnpm + Turborepo. pnpm is not installed on this machine yet. | **Now, with pnpm + Turborepo** (2026-11-27). New work lands in its final place from phase 1. Folders are created only when their phase starts (phase 1: `apps/api`, `apps/dashboard`, `packages/shared`, `packages/db`); `packages/ui` is deferred until a second app needs shared components. |
| 2 | Keep running TypeScript directly with Node 24 type stripping, or add a build step (tsx / tsup)? | Current repo has no server build step. | **Keep running `.ts` directly** (2026-11-27). Simpler for the apps; only `sdk-browser` gets a tsup build because it is published to npm. |
| 3 | Sessions or JWT for dashboard auth? | Sessions (cookie + Redis store) are simpler and safer for a first-party dashboard. | **Sessions** (2026-11-29). One first-party dashboard, Redis is in the stack anyway, and logout or role changes take effect instantly. JWT can't be revoked without rebuilding server state. The SDK uses the project key, not user auth. |
| 4 | Prisma as the ORM? | The plan says yes; the current CLAUDE.md says ask before choosing. | **Prisma** (2026-11-27). One schema file shared by api and worker, generated types, built-in migrations. Lives in `packages/db`. |
| 5 | What happens to the sample `posts` route and `public/` pages? | Likely delete once the api app exists. | **Delete during the move** (2026-11-27). Not part of Crashlens; `GET /api/health` becomes the first real endpoint. |
| 6 | Final product name? | "Crashlens" is a placeholder. | |
| 7 | Deploy target: Railway or Fly.io? | Portfolio already runs on Railway. | |
| 8 | Libraries for the first dashboard screens? | React Router or TanStack, TanStack Query and Tailwind are in the plan. | **Plain React and CSS** (2026-12-28). No new packages for login and project screens; revisit for the phase 3 issue list. |
| 9 | Queue between ingest and worker? | Plan names Redis Streams and BullMQ. | **Redis Streams** (2026-12-30). No new package, and consumer groups and acknowledgements stay visible. BullMQ can still be added for alert jobs. |
| 10 | Where does a raw crash go before grouping exists? | `events.issue_id` was required. | **Optional `issue_id` plus `project_id`** (2026-12-30). Phase 3 fills in the issue. |
| 11 | Ingest limits until plans exist? | | **600 events a minute per project, 10,000 a month per organization on `free`** (2026-12-30). Constants in `apps/ingest/src/lib/limits.ts`; phase 5 ties them to real plans. |
| 12 | Should the SDK capture console messages by default? | They can contain personal data. | **On by default for now** (2026-12-31). Revisit before publishing the SDK. |
