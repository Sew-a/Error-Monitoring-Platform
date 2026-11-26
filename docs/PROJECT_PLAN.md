# Crashlens: project plan

Source: "Error monitoring platform — project plan" (Nov 25, 2026, Sev). Working name **Crashlens**
(placeholder, can be renamed anytime).

## Overview

A self-hostable SaaS that catches frontend errors, groups them into issues, and replays the user
session that led to each crash. A smaller Sentry plus LogRocket, built with React, Node/Express and
PostgreSQL.

- **Who uses it:** frontend teams who want to know what broke, for whom, and how to reproduce it.
- **What it teaches:** SDK design, high-volume ingestion, background workers, multi-tenant SaaS
  (orgs, roles, billing), and a data-heavy React dashboard.

## How it works

Errors flow down the write path; the team reads them through the read path.

```
WRITE PATH (customer's app)      STORAGE / OUTPUTS               READ PATH (your team)

sdk-browser                                                       dashboard (React)
  catches errors, breadcrumbs,                                      issues, stack traces,
  records rrweb replay                                              replay player, settings
     │ HTTPS batch                                                       │
     ▼                                                                   ▼
ingest (Express) ───────────▶  Object storage (S3/MinIO)  ◀──────  api (Express)
  checks API key + quota,        replay chunks,                     auth, orgs + roles,
  queues event, returns 202      source map files                   issue queries, billing
     │                                                              │            │
     ▼                                                              ▼            │
Redis Streams + BullMQ           PostgreSQL  ◀──────────────────────┘            │
  buffers spikes so ingest   ┌─▶   orgs, projects, issues,                       │
  never waits on processing  │     events, alert rules                           ▼
     │                       │                                                 Stripe
     ▼                       │                                                   subscriptions,
worker  ─────────────────────┘                                                   plan limits
  un-minifies stack, groups  ───▶  Alerts                                        via webhooks
  into issues, fires alerts          email, Slack, webhooks
                                     on new or spiking issues
```

The key idea: **ingest only accepts and queues events**, so traffic spikes never slow it down. All
heavy work (symbolication, grouping, alerting) happens in the **worker**.

## Code groups (target layout)

One pnpm + Turborepo monorepo with four apps and four shared packages.

```
crashlens/
├─ apps/
│  ├─ dashboard/     React + Vite: issues, replay player, settings, billing
│  ├─ api/           Express: auth, orgs, projects, issues, billing webhooks
│  ├─ ingest/        Express: tiny, fast endpoint that only accepts events
│  └─ worker/        BullMQ workers: grouping, symbolication, alerts, cleanup
├─ packages/
│  ├─ sdk-browser/   npm SDK: catch errors, breadcrumbs, rrweb replay, send
│  ├─ shared/        zod schemas + types for events, issues, API contracts
│  ├─ db/            Prisma schema, migrations, seed data
│  └─ ui/            shared React components (tables, charts, code view)
├─ demo-app/         a buggy React app that uses the SDK, for testing
└─ docker-compose.yml  Postgres, Redis, MinIO (S3), Mailpit
```

| Group | Responsibility | Key things to learn |
| --- | --- | --- |
| sdk-browser | Capture errors, context, breadcrumbs and session replay; batch and send | `window.onerror`, `unhandledrejection`, rrweb, beacon API, bundle size |
| ingest | Validate API key, check quota, push raw event to a queue, return 202 fast | rate limiting, backpressure, Redis Streams |
| worker | Un-minify stack, fingerprint, upsert issue, store event, fire alerts | source maps, idempotency, retries, job queues |
| api | Auth, orgs and roles, projects, API keys, issue queries, Stripe | middleware, RBAC, pagination, webhooks |
| dashboard | Issue list, issue detail, stack trace, replay player, charts, settings | virtualized lists, URL state, data fetching, realtime updates |
| db | One schema shared by api and worker | Prisma, indexes, partitioning, retention |

## Event lifecycle

One crash goes from the user's browser to a developer's alert in seven steps.

1. **Capture:** the SDK catches the error and attaches breadcrumbs (clicks, requests, console),
   browser info and release version.
2. **Send:** events are batched and sent with the project's public key; replay chunks upload
   separately, compressed.
3. **Accept:** ingest checks the key and quota, pushes the raw event to Redis Streams, and returns
   `202` within milliseconds.
4. **Symbolicate:** a worker maps the minified stack trace back to original files using the
   uploaded source maps.
5. **Group:** the worker builds a fingerprint from the top frames and error type, then creates a new
   issue or adds to an existing one.
6. **Alert:** if the issue is new, regressed, or spiking, alert rules send email, Slack or webhook
   notifications.
7. **Triage:** the developer opens the issue in the dashboard, reads the stack trace, watches the
   replay, then resolves or assigns it.

## Data model

Ten core tables in PostgreSQL. Replay chunks and source maps live in object storage (S3/MinIO);
the database only stores their keys.

| Table | Holds | Key fields |
| --- | --- | --- |
| users | People who sign in | email, password_hash, oauth_id |
| organizations | A paying customer | name, plan, stripe_customer_id |
| memberships | User ↔ org with a role | user_id, org_id, role (owner, admin, member) |
| projects | One app being monitored | org_id, name, platform, public_key |
| releases | A deployed version | project_id, version, created_at |
| source_maps | Uploaded map files per release | release_id, file_name, storage_key |
| issues | A group of identical errors | project_id, fingerprint, title, status, first_seen, last_seen, event_count |
| events | One occurrence of an error | issue_id, timestamp, stack (JSONB), context (JSONB), replay_id |
| replays | One recorded session | project_id, session_id, duration, chunk_keys |
| alert_rules | When and where to notify | project_id, condition, channel, target |

The `events` table grows fastest: partition it by month and drop old partitions according to each
plan's retention.

## Tech stack

| Layer | Choice |
| --- | --- |
| Monorepo | pnpm workspaces + Turborepo, TypeScript everywhere |
| Frontend | React, Vite, TanStack Query + Router, Tailwind, Recharts, rrweb-player |
| SDK | TypeScript, rrweb, tsup for bundling, published to npm |
| Backend | Node.js, Express, zod validation, Pino logging |
| Data | PostgreSQL + Prisma, Redis (queues, rate limits, cache), MinIO / S3 |
| Jobs | BullMQ on Redis |
| Auth and billing | Sessions or JWT, Google OAuth, Stripe subscriptions |
| Testing | Vitest, Supertest, Playwright against the demo app |
| Ops | Docker Compose locally, GitHub Actions CI, deploy to Railway or Fly.io |

Build phases and progress live in [ROADMAP.md](ROADMAP.md).
