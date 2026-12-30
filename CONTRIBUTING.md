# Contributing

Bug reports and ideas are welcome. For anything larger than a small fix, open an issue before writing
code, because the build order follows the [roadmap](docs/ROADMAP.md).

## Setup

Follow the [quick start](README.md#quick-start), then make sure these pass:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## House rules

- **No build step for the apps.** Node 24 runs the `.ts` files directly, so relative imports end in
  `.ts`, type-only imports use `import type`, and `enum`, `namespace` and constructor parameter
  properties are not allowed.
- **Ingest stays small.** It validates, queues and answers `202`. Heavy work belongs in the worker.
- **Every api query is scoped to the caller's organization.**
- **Shared shapes live once**, as zod schemas in `packages/shared`.
- Discuss new dependencies in an issue first.
- Code has no explanatory comments; put the reasoning in the pull request.
