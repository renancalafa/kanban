# Backend development roadmap

Break the Kanban API into small vertical slices until the backend is ready for a frontend. Each phase should end with **working endpoints**, **Swagger docs**, **tests**, and a **commit**.

## Current state

Scaffold only:

- Express + TypeScript (ESM) + Prisma 7 (MySQL)
- Full data model migrated (`User`, `Role`, `Permission`, `RolePermission`, `Project`, `UserProject`, `Column`, `Task`, `Tag`, `TagTask`)
- `GET /api/health`, Swagger UI, Vitest + Husky
- Controllers/services empty — no auth, CRUD, seed, or RBAC enforcement

---

## Guiding principles

1. Prefer **thin vertical slices** (one feature end-to-end) over large horizontal layers.
2. Every mutating route eventually goes through **project-scoped RBAC** (`UserProject.role` → permissions).
3. Keep unit tests fast (mock Prisma); add integration tests only when needed.
4. Document new routes with `@openapi` JSDoc so `/api-docs` stays the frontend contract.

---



## Phases



### Phase 0 — Foundations

Shared plumbing before domain features. Work these tasks in order; each task is a small, completable unit.

#### 0.1 — App error types

**Recipe:** [docs/recipes/0.1-app-error-types.md](./recipes/0.1-app-error-types.md)

- [x] Create `src/errors/AppError.ts` (or similar) with a base class / factory for HTTP errors
- [x] Support at least: `400` (validation), `401` (unauthenticated), `403` (forbidden), `404` (not found), `409` (conflict)
- [x] Include a stable `code` or `message` field suitable for API clients

#### 0.2 — Central error handler

- [ ] Extend `src/middleware/errorHandler.ts` to recognize `AppError` and map status + body
- [ ] Normalize response shape, e.g. `{ error: { message, code?, details? } }`
- [ ] Keep unexpected errors as `500` without leaking stack traces in production
- [ ] Add a small unit test for known vs unknown errors (optional but recommended)

#### 0.3 — Install and wire Zod

- [ ] `npm install zod`
- [ ] Decide validation placement: middleware vs controller helper (prefer a shared helper)

#### 0.4 — Validation helpers

- [ ] Create `src/middleware/validate.ts` or `src/lib/validate.ts`
- [ ] Helper(s) to parse `req.body`, `req.params`, and `req.query` with Zod schemas
- [ ] On failure, throw `400` with field-level `details` (Zod `flatten()` or equivalent)
- [ ] Smoke-test with a temporary schema on an existing route or a tiny test-only route

#### 0.5 — Permission catalog (constants)

- [ ] Create `src/constants/permissions.ts` listing permission slugs used later by seed and RBAC  
  Suggested starting set:  
  `view_project`, `manage_members`, `manage_columns`, `create_task`, `update_task`, `move_task`, `claim_task`, `manage_tags`, `manage_users` (adjust as needed)
- [ ] Create `src/constants/roles.ts` for `admin`, `supervisor`, `member`

#### 0.6 — Role → permission matrix

- [ ] Document in code (or a small table in seed comments) which roles get which permissions  
  Example baseline:  
  - **member:** `view_project`, `move_task`, `claim_task`  
  - **supervisor:** member + `create_task`, `update_task`, `manage_columns`, `manage_tags`  
  - **admin:** all of the above + `manage_members`, `manage_users`
- [ ] Keep this matrix as the single source of truth for the seed

#### 0.7 — Prisma seed script

- [ ] Create `prisma/seed.ts` (TS via `tsx`)
- [ ] Upsert roles: `admin`, `supervisor`, `member`
- [ ] Upsert permissions from the catalog
- [ ] Upsert `RolePermission` rows from the matrix
- [ ] Create a demo user (with a known password hash placeholder — real hashing lands in Phase 1)
- [ ] Create a demo project owned by that user
- [ ] Add owner to `UserProject` with role `admin`
- [ ] Optionally seed default columns (`To Do`, `In Progress`, `Done`) for the demo project

#### 0.8 — Seed wiring

- [ ] Add `prisma.seed` (or `package.json` `prisma.seed`) pointing at `tsx prisma/seed.ts`
- [ ] Add script `db:seed` → `prisma db seed`
- [ ] Document seed credentials / demo data in `README.md` (or `.env.example` comments)
- [ ] Run seed successfully against local MySQL; verify in Prisma Studio

#### 0.9 — Phase 0 verification

- [ ] `npm run typecheck` / `npm run lint` / `npm test` pass
- [ ] Hitting a route with invalid body returns the new `400` shape (once a validated route exists)
- [ ] `npm run db:seed` is idempotent (safe to re-run)
- [ ] Commit Phase 0 as a focused change set

**Done when:**

1. Errors share one JSON shape across the app.  
2. Zod helpers are ready for Phase 1+ routes.  
3. `npm run db:seed` fills roles, permissions, and a demo project/user.

---



### Phase 1 — Auth


| Task             | Notes                                      |
| ---------------- | ------------------------------------------ |
| Register / login | Hash passwords (`passwordHash`); issue JWT |
| Auth middleware  | `Authorization: Bearer …`                  |
| `GET /api/me`    | Current user profile                       |


**Done when:** a client can register, log in, and call protected routes with a token.

---



### Phase 2 — Projects + membership


| Task                  | Notes                                                             |
| --------------------- | ----------------------------------------------------------------- |
| Project CRUD          | Creator becomes `ownerId` and `UserProject` member (e.g. admin)   |
| Membership            | List / add / update / remove members via `UserProject` + `roleId` |
| Project-scoped checks | User must belong to the project before acting                     |


**Done when:** a user can create a project and manage members/roles on it.

---



### Phase 3 — Board surface (columns + tasks)


| Task        | Notes                                                |
| ----------- | ---------------------------------------------------- |
| Board read  | Load project: columns + tasks (+ tags) for UI render |
| Column CRUD | Include `position`                                   |
| Task CRUD   | Create / update / archive; optional `assigneeId`     |


**Done when:** the frontend can render a full board from one or a few endpoints.

---



### Phase 4 — Drag & drop


| Task                 | Notes                                                         |
| -------------------- | ------------------------------------------------------------- |
| Move / reorder tasks | Within and across columns; update `position` in a transaction |
| Reorder columns      | Update `position` safely                                      |


**Done when:** DnD UI actions map 1:1 to API calls with durable ordering.

---



### Phase 5 — Tags


| Task            | Notes                                                      |
| --------------- | ---------------------------------------------------------- |
| Tag CRUD        | `title` unique (global, per schema); linked to `projectId` |
| Attach / detach | `TagTask` join                                             |


**Done when:** the board can show and manage tags on tasks.

---



### Phase 6 — RBAC hardening


| Task                | Notes                                                                   |
| ------------------- | ----------------------------------------------------------------------- |
| Enforce permissions | On every mutating route (`move_task`, `create_task`, `manage_users`, …) |
| Clear denials       | Return `403` when the project role lacks the permission                 |


**Done when:** admin / supervisor / member behave as designed on real requests.

---



### Phase 7 — Frontend-ready polish


| Task                   | Notes                                       |
| ---------------------- | ------------------------------------------- |
| Pagination / filtering | Where lists can grow (tasks, members)       |
| OpenAPI completeness   | All routes documented and accurate          |
| Optional later         | Refresh tokens, rate limits, Docker Compose |


**Done when:** the UI can be built against `/api-docs` without guessing contracts.

---



## Recommended order

```text
0 Foundations → 1 Auth → 2 Projects → 3 Board → 4 DnD → 5 Tags → 6 RBAC polish → 7 Docs polish
```

Phases **3–4** are the heart of the Kanban UI. **Auth + projects** come first so the board is never anonymous.

---



## Definition of “backend ready for frontend”

A SPA can:

1. Register / login
2. List and open projects
3. Load a board (columns + tasks + tags)
4. Create / edit / archive tasks and columns
5. Drag tasks and columns with persistence
6. Respect role permissions

---



## Progress checklist

- [ ] Phase 0 — Foundations  
- [ ] Phase 1 — Auth  
- [ ] Phase 2 — Projects + membership  
- [ ] Phase 3 — Board surface  
- [ ] Phase 4 — Drag & drop  
- [ ] Phase 5 — Tags  
- [ ] Phase 6 — RBAC hardening  
- [ ] Phase 7 — Frontend-ready polish  

---



## Related docs

- [API setup guide](./API_SETUP_GUIDE.md) — stack bootstrap  
- [README](../README.md) — quick start and scripts

