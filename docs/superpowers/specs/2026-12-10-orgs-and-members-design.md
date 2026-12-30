# Organizations and members: design

## Why

Phase 1 roadmap item: "Organizations + memberships with roles, RBAC middleware". Projects and API
keys belong to an organization, so this comes first. It is also where multi-tenant access control
gets learned.

## Scope

- In: create and view organizations; add an existing user by email; change roles; remove members;
  leave an organization; role enforcement.
- Out: email invitations, renaming or deleting an organization, dashboard screens, projects.

## Approaches

- **A. Route middleware that reads the membership from the database (picked).** Each route shows its
  rule, and role changes apply on the next request. Costs one query per request.
- **B. Roles kept in the session.** No extra query, but access stays stale after a demotion or removal.
- **C. Checks inside each controller.** No middleware, but easy to forget on a new handler.

## Routes

All under `/api/orgs`, all require login.

| Method and path | Minimum role | Result |
| --- | --- | --- |
| `POST /` | none | 201, new org; the caller becomes owner |
| `GET /` | none | the caller's orgs, each with the caller's role |
| `GET /:orgId` | member | the org and the caller's role |
| `GET /:orgId/members` | member | members: user id, email, name, role |
| `POST /:orgId/members` | admin | 201; body `email`, `role` (default `member`) |
| `PATCH /:orgId/members/:userId` | admin | the updated member; body `role` |
| `DELETE /:orgId/members/:userId` | member | 204; removing someone else needs admin |

## Rules

- Only an owner can grant the owner role, or change or remove an owner.
- Any member can leave. The last owner cannot leave or be demoted (409).
- Not a member, unknown org or malformed id: 404, so outsiders cannot tell an org exists.
- Member but role too low: 403.
- Adding an email with no account: 404. Already a member: 409.

## How it fits

- `requireRole(minimum)` ranks owner above admin above member and stores the caller's membership in
  `res.locals`.
- Rules that depend on the target member (owner protection, last owner, self-removal) live in the
  controller, because the middleware only knows the caller.
- The last-owner check and the write happen in one serializable transaction, so two owners cannot
  demote each other at the same moment. A write conflict returns 409.
- Request body schemas go in `packages/shared`.

## Constraints

No new packages and no migration. Sev writes the application files from full contents given in chat.
Nothing is committed.

## Accepted for now

Adding by email lets an org admin learn whether an account exists. Email invitations would remove
this later.
