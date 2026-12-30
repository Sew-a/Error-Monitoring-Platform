# Phase 2: capture and ingest

A crash in a customer's app has to reach the `events` table without slowing that app down. Done when
a crash from `demo-app/` is a row in Postgres. Nothing from phase 3: no grouping, no source maps, no
event screens.

## Path of one crash

```
sdk-browser  --POST /v1/events?key=pk_…-->  ingest  --XADD-->  Redis Stream  --XREADGROUP-->  worker  -->  events
```

## Decisions made with Sev (2026-12-30)

| Question | Options considered | Picked |
| --- | --- | --- |
| Where a raw crash is stored, since `events.issue_id` was required | optional `issue_id` plus `project_id`; basic grouping now; separate `raw_events` table | **optional `issue_id` plus `project_id`**: smallest change, phase 3 fills the issue |
| Queue between ingest and worker | Redis Streams; BullMQ | **Redis Streams**: no new package, and it shows consumer groups and acknowledgements |
| Packages | tsup, express, redis, react, react-dom, vite, plugin-react | approved |

## Choices left to the builder

- The event shape is one zod schema in `packages/shared`. Its size limits live in a file without zod,
  so the SDK can use them without bundling zod.
- The body is sent as `text/plain` with the key in the query string: `sendBeacon` cannot set headers,
  and this avoids a CORS preflight.
- Ingest creates the event id, so a worker retry cannot insert the same event twice.
- Limits: 600 events per minute per project, 10,000 events per month per organization on the free
  plan. A rejected request counts against neither.
- The worker acknowledges only after the row is written. An entry that fails 5 times while the
  database is reachable moves to `events:dead`.
- Query strings are removed from captured URLs, and typed input is never captured.
- Tests use `node:test`.
