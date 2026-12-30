<div align="center">

# Crashlens

**Know what broke, for whom, and what they did right before it.**

A self-hostable error monitoring platform for frontend teams.

[![CI](https://github.com/Sew-a/Error-Monitoring-Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/Sew-a/Error-Monitoring-Platform/actions/workflows/ci.yml)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)
![Node 24](https://img.shields.io/badge/node-24-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Status](https://img.shields.io/badge/status-in%20development-orange)

[Quick start](#quick-start) · [Using the SDK](#using-the-sdk) · [Architecture](#architecture) · [Roadmap](#roadmap)

</div>

![Crashlens dashboard showing an organization, its projects and their keys](docs/images/dashboard.png)

Add a small SDK to your web app. When something crashes, Crashlens records the error together with the
clicks, requests and console messages that led to it, and stores it on servers you control.

> [!NOTE]
> Crashlens is in active development. Capturing and storing crashes works today. Browsing them in the
> dashboard is the next milestone. See [what works](#what-works-today).

## What works today

| | Feature |
| --- | --- |
| ✅ | **Automatic capture** of uncaught errors and unhandled promise rejections |
| ✅ | **Breadcrumbs**: the last 30 clicks, `fetch`/XHR requests and console messages before a crash |
| ✅ | **Sends on page close**, so a crash right before leaving still gets reported |
| ✅ | **Fast intake** that validates, queues and answers `202` |
| ✅ | **Queued storage**: accepted events wait in Redis while the worker or database is down |
| ✅ | **Rate limits** per project and **monthly quotas** per organization |
| ✅ | **Teams**: organizations, projects, and owner / admin / member roles |
| 🔜 | Grouping into issues, readable stack traces from source maps, issue screens |
| 🔜 | Session replay, alerts by email, Slack and webhook |

## Quick start

You need [Node.js 24](https://nodejs.org), [pnpm 12](https://pnpm.io) and
[Docker](https://www.docker.com).

```bash
git clone https://github.com/Sew-a/Error-Monitoring-Platform.git
cd Error-Monitoring-Platform

pnpm install
cp .env.example .env
docker compose up -d --wait

pnpm --filter @crashlens/db db:generate
pnpm --filter @crashlens/db exec prisma migrate deploy

pnpm dev
```

Set `SESSION_SECRET` in `.env` to a long random string before using it for anything real.

| App | Address |
| --- | --- |
| Dashboard | http://localhost:3000 |
| Demo shop | http://localhost:3100 |
| API | http://localhost:8000 |
| Ingest | http://localhost:8001 |

### See your first crash

1. Open the dashboard, create an account, an organization and a project, then copy the project key.
2. Open the demo shop, paste the key and press **Use key**.
3. Press any of the four buttons below it. They all break on purpose.
4. Run `pnpm --filter @crashlens/db db:studio` and open the events table.

![Demo shop with buttons that each trigger a different kind of error](docs/images/demo-app.png)

## Using the SDK

The SDK is not on npm yet. Inside this repository, add it to a workspace app as
`"@crashlens/sdk-browser": "workspace:*"`.

**Start it** as early as possible in your app:

```ts
import { init } from "@crashlens/sdk-browser";

init({
  key: "pk_your_project_key",
  release: "shop@1.4.0",
  endpoint: "http://localhost:8001",
});
```

From here, uncaught errors and unhandled rejections are reported automatically.

**Report an error you handled yourself:**

```ts
import { captureException } from "@crashlens/sdk-browser";

try {
  applyCoupon(code);
} catch (error) {
  captureException(error);
}
```

**Report errors from a React error boundary:**

```tsx
import { Component } from "react";
import type { ReactNode } from "react";
import { captureException } from "@crashlens/sdk-browser";

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    captureException(error);
  }

  render() {
    return this.state.failed ? <p>Something went wrong.</p> : this.props.children;
  }
}
```

| Function | What it does |
| --- | --- |
| `init({ key, release?, endpoint? })` | Starts capturing. `endpoint` defaults to `http://localhost:8001` |
| `captureException(error)` | Reports an error by hand |
| `flush()` | Sends queued events now; returns a promise |
| `close()` | Sends what is left and stops capturing |

### What an event looks like

```json
{
  "timestamp": "2026-12-30T20:23:50.434Z",
  "release": "shop@1.4.0",
  "mechanism": "unhandledrejection",
  "error": {
    "type": "Error",
    "message": "Checkout failed with status 404",
    "stack": "Error: Checkout failed with status 404\n    at checkout (App.tsx:27:11)"
  },
  "breadcrumbs": [
    { "type": "click", "timestamp": "2026-12-30T20:23:50.401Z", "message": "button \"Check out\"" },
    { "type": "fetch", "timestamp": "2026-12-30T20:23:50.430Z", "message": "POST /api/checkout 404 4ms" }
  ],
  "context": {
    "url": "https://shop.example.com/cart",
    "userAgent": "Mozilla/5.0 ...",
    "language": "en-US",
    "viewport": { "width": 1280, "height": 720 }
  }
}
```

### Sending events without the SDK

`POST /v1/events?key=<project key>` accepts 1 to 20 events per request:

```bash
curl -i "http://localhost:8001/v1/events?key=pk_your_project_key" \
  -H "content-type: application/json" \
  -d '{"events":[{"timestamp":"2026-12-30T20:00:00Z","mechanism":"manual","error":{"type":"Error","message":"Hello from curl"},"breadcrumbs":[],"context":{"url":"http://localhost/","userAgent":"curl","language":"en","viewport":{"width":0,"height":0}}}]}'
```

| Status | Meaning |
| --- | --- |
| `202` | Accepted and queued |
| `400` | The body is not a valid batch |
| `401` | Unknown project key |
| `413` | The body is over 256 KB |
| `429` | Rate limit or monthly quota reached; see `Retry-After` |
| `503` | The service cannot accept events right now |

### Privacy

- Query strings are removed from the page and request URLs Crashlens records.
- Text typed into fields is not recorded.
- Console messages and button or link labels **are** recorded, so avoid logging personal data.

## Architecture

```mermaid
flowchart LR
  subgraph app["Your web app"]
    SDK["sdk-browser"]
  end
  SDK -- "POST /v1/events" --> Ingest["ingest<br/>key, limits, validation"]
  Ingest --> Stream[("Redis Stream")]
  Stream --> Worker["worker<br/>store, retry"]
  Worker --> DB[("PostgreSQL")]
  Dashboard["dashboard"] --> API["api<br/>auth, orgs, projects"]
  API --> DB
```

Receiving an event and processing it are separate on purpose. Ingest does as little as possible, so a
spike of crashes fills the queue instead of slowing the intake down. The worker removes an event from
the queue only after it is saved, and each event has a fixed id, so a retry never stores it twice.
Events that keep failing are set aside in their own stream.

| Folder | What it is |
| --- | --- |
| [`apps/dashboard`](apps/dashboard) | React app for accounts, organizations and projects |
| [`apps/api`](apps/api) | Express API behind the dashboard |
| [`apps/ingest`](apps/ingest) | Express service that only accepts events |
| [`apps/worker`](apps/worker) | Reads the queue and writes to PostgreSQL |
| [`packages/sdk-browser`](packages/sdk-browser) | The browser SDK |
| [`packages/shared`](packages/shared) | zod schemas and limits shared across the workspaces |
| [`packages/db`](packages/db) | Prisma schema, migrations and client |
| [`demo-app`](demo-app) | A shop that crashes on purpose |

**Built with** TypeScript, React 19, Vite, Express 5, PostgreSQL 18, Prisma 7, Redis 8 Streams, zod,
pnpm and Turborepo.

## Development

```bash
pnpm dev          # start everything
pnpm typecheck    # type-check every workspace
pnpm test         # unit tests, no Docker needed
pnpm build        # build the SDK, dashboard and demo
```

## Roadmap

- [x] **Foundation**: accounts, organizations, roles, projects and keys
- [x] **Capture and ingest**: SDK, intake, queue, worker and demo app
- [ ] **Issues**: grouping, source maps, issue list and detail screens
- [ ] **Replay and alerts**: watch the session behind a crash, get notified
- [ ] **Launch**: plans and billing, hosted demo, SDK on npm

When it is finished, a crash in production will become one readable issue with its original source
lines, a replay of the session and an alert to the right people. The full checklist is in
[docs/ROADMAP.md](docs/ROADMAP.md) and the design in [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md).

## Contributing

Ideas and bug reports are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). To report a security
problem, see [SECURITY.md](SECURITY.md).

## License

[ISC](LICENSE) © Sevak Avetisyan
