# Organizations and Members Implementation Plan

> **For agentic workers:** Sev writes the application files in this project. Do not use
> subagent-driven-development or executing-plans to write them. For each task: test the code first,
> give Sev the full file contents in chat with the practices and reasons, wait while Sev writes
> them, then run the task's checks against Sev's files. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Users can create organizations and manage members, with roles enforced on every org route.

**Architecture:** A `requireRole(minimum)` middleware reads the caller's membership from Postgres on
each request. Rules that depend on the target member live in the controller, inside a serializable
transaction when they change or remove a membership.

**Tech Stack:** Express 5, Prisma 7 (`@crashlens/db`), zod 4 (`@crashlens/shared`), Node 24.

**Spec:** [2026-12-10-orgs-and-members-design.md](../specs/2026-12-10-orgs-and-members-design.md)

## Global Constraints

- No new packages and no migration.
- No commits.
- No comments in code, except the existing `// @desc` / `// @route` convention where present.
- Relative imports end in `.ts`; type-only imports use `import type`; no `enum` or `namespace`.
- Errors go through `next(httpError(status, message))`; responses are `{ msg }`.
- Every org query is scoped by `orgId` and the caller's membership.
- Checks are HTTP requests against `pnpm --filter @crashlens/api dev` with Docker services up,
  from a throwaway script outside the repo. No test framework is installed yet.

## Review Focus

- Adding `"  Bob@Example.COM "` finds `bob@example.com` (Task 3).
- A request with no JSON body returns 400, not 500 (Task 2).
- An admin adding someone as `owner` gets 403 (Task 3).
- Two owners demoting each other at once leaves exactly one owner (Task 4).
- A removed member's next request returns 404 with the same session (Task 4).

---

### Task 1: Request schemas

**Files:**
- Modify: `packages/shared/src/schemas/organization.ts`

**Interfaces:**
- Consumes: `emailSchema` from `./user.ts`; existing `roleSchema`, `createOrganizationSchema`, `Role`.
- Produces: `idSchema = z.uuid()`; `addMemberSchema` `{ email, role }` with `role` defaulting to
  `"member"`; `changeRoleSchema` `{ role }`; types `AddMemberInput`, `ChangeRoleInput`.

- [ ] **Step 1: Write the three schemas and two types**
- [ ] **Step 2: Check behaviour**

`addMemberSchema.parse({ email: " Bob@Example.COM " })` gives
`{ email: "bob@example.com", role: "member" }`; `changeRoleSchema.safeParse({ role: "boss" })` and
`idSchema.safeParse("abc")` both fail. `pnpm typecheck` passes.

### Task 2: Role middleware and organization routes

**Files:**
- Create: `apps/api/src/middleware/requireRole.ts`
- Create: `apps/api/src/controllers/orgController.ts`
- Create: `apps/api/src/routes/orgs.ts`
- Modify: `apps/api/src/app.ts` (mount at `/api/orgs`)

**Interfaces:**
- Consumes: `idSchema`, `createOrganizationSchema`, `Role`, `requireAuth`, `httpError`.
- Produces: `requireRole(minimum: Role)` returning an Express middleware that sets
  `res.locals.membership: { userId: string; orgId: string; role: Role }`;
  `hasRole(role: Role, minimum: Role): boolean`, exported from the same file;
  controllers `createOrg`, `listOrgs`, `getOrg`. An org response is `{ id, name, role }`.

- [ ] **Step 1: Write `requireRole`**

Rank `member < admin < owner` explicitly (do not rely on the order in `roleSchema`). A malformed
`orgId` or no membership gives 404 `"Organization not found"`; too low a role gives 403
`"Not allowed"`.

- [ ] **Step 2: Write the controllers, router and mount**

`router.use(requireAuth)` covers every route. `createOrg` creates the org and the owner membership
in one nested write. Invalid body: 400.

- [ ] **Step 3: Check**

| Request | Expected |
| --- | --- |
| `POST /api/orgs` logged out | 401 |
| `POST /api/orgs` `{ "name": "Acme" }` | 201, `role: "owner"` |
| `POST /api/orgs` with no body | 400 |
| `GET /api/orgs` | contains Acme with `role: "owner"` |
| `GET /api/orgs/:id` as owner | 200 |
| same, as a second user | 404 |
| `GET /api/orgs/abc` | 404 |

### Task 3: List and add members

**Files:**
- Create: `apps/api/src/controllers/memberController.ts`
- Modify: `apps/api/src/routes/orgs.ts`

**Interfaces:**
- Consumes: `requireRole`, `res.locals.membership`, `addMemberSchema`.
- Produces: controllers `listMembers`, `addMember`. A member response is
  `{ userId, email, name, role }`, never `passwordHash`.

- [ ] **Step 1: Write both controllers and routes**

Unknown email: 404 `"No user with that email"`. Prisma `P2002`: 409 `"Already a member"`.
`role: "owner"` from a non-owner: 403.

- [ ] **Step 2: Check**

| Request | Expected |
| --- | --- |
| owner adds `"  Bob@Example.COM "` | 201, `role: "member"` |
| owner adds Bob again | 409 |
| owner adds an unknown email | 404 |
| Bob (member) adds someone | 403 |
| an admin adds someone as `owner` | 403 |
| Bob lists members | 200, no `passwordHash` |

### Task 4: Change roles, remove and leave

**Files:**
- Modify: `apps/api/src/controllers/memberController.ts`
- Modify: `apps/api/src/routes/orgs.ts`

**Interfaces:**
- Consumes: `changeRoleSchema`, `idSchema`, `hasRole`, `res.locals.membership`.
- Produces: controllers `changeRole` (route minimum `admin`) and `removeMember` (route minimum
  `member`).

- [ ] **Step 1: Write both controllers and routes**

Read the target, check the rules, count owners and write inside one
`prisma.$transaction(..., { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })`.
Re-read the caller's membership inside the transaction too, so a caller demoted a moment ago cannot
still act. Malformed or unknown `userId`: 404 `"Member not found"`. Touching an owner or granting
`owner` without being one: 403. Removing the last owner or demoting them: 409
`"An organization needs an owner"`. Write conflict (`P2034`, or `DriverAdapterError` `TransactionWriteConflict` from the pg adapter):
409 `"Please try again"`.

- [ ] **Step 2: Check**

| Request | Expected |
| --- | --- |
| owner makes Bob `admin` | 200 |
| Bob (admin) demotes the owner | 403 |
| Bob (admin) grants `owner` | 403 |
| the only owner leaves, or demotes themselves | 409 |
| a member removes someone else | 403 |
| a member removes themselves | 204 |
| removed member calls `GET /api/orgs/:id` | 404 |
| with two owners, one demotes themselves | 200 |
| two owners demote each other at once, 20 rounds | exactly one owner every round, no 500 |

### Task 5: Update the docs

**Files:**
- Modify: `docs/ROADMAP.md`, `CLAUDE.md`

- [ ] **Step 1:** Tick "Organizations + memberships with roles" in the roadmap, and add
  `requireRole.ts`, `orgController.ts`, `memberController.ts` and `orgs.ts` to the layout in
  `CLAUDE.md`. Claude makes these edits.
- [ ] **Step 2:** `pnpm typecheck` passes.
