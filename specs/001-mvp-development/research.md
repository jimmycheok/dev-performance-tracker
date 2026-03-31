# Research: Developer Performance Tracker — MVP Phase 1

**Branch**: `001-mvp-development`
**Date**: 2026-03-31
**Status**: Complete — all unknowns resolved

---

## Overview

The tech stack for DPT Phase 1 is largely pre-determined by the requirements document and Appbay Studio's constitution. Three architectural areas required active research: Turborepo monorepo structure, NestJS JWT refresh token rotation, and @dnd-kit optimistic Kanban with TanStack Query. All three are resolved below.

---

## Decision 1: Turborepo Monorepo Package Structure

**Decision**: Turborepo monorepo with pnpm workspaces, structured as `apps/` + `packages/` with strict type-only exports from shared packages.

**Rationale**: DPT has two separate deployable services (NestJS API on ECS Fargate, Next.js web on ECS Fargate or Vercel). Sharing TypeScript types between frontend and backend without shipping the Prisma client to the browser is the primary challenge. The solution is a `packages/database` package that exports types only — the Prisma client is imported directly by `apps/api` using `@prisma/client`.

**Package layout**:

```
apps/
  api/        ← NestJS 10; imports @prisma/client and @dpt/database (types), @dpt/shared
  web/        ← Next.js 14; imports @dpt/database (types only), @dpt/shared
packages/
  database/   ← Prisma schema, migrations; exports types only (no PrismaClient)
  shared/     ← TypeScript types/enums shared between api and web (DTOs, enums)
  config/     ← Shared ESLint, TypeScript, Prettier configurations
```

**Key implementation detail**: `packages/database/src/index.ts` re-exports Prisma-generated types but never instantiates or exports `PrismaClient`. The `apps/api` module contains a `PrismaService` singleton that wraps `new PrismaClient()` in a NestJS provider. The `apps/web` can safely import `User`, `Project`, `Task` etc. as TypeScript types without any Node.js-only dependencies reaching the browser.

**Turbo pipeline**: `^build` ordering ensures packages build before apps. `dev` task has `persistent: true` and `cache: false` for long-running watch processes. Database generate task runs before API build.

**Environment variables**: Root `.env.local` (gitignored) holds `DATABASE_URL`, `REDIS_URL`. App-specific env files override. Only `NEXT_PUBLIC_*` vars reach the Next.js frontend. All secrets via AWS Secrets Manager in production.

**Alternatives considered**:
- Single monolith (rejected): API and web deployments need independent scaling and separate Docker images
- Yarn workspaces (rejected): pnpm's stricter hoisting prevents phantom dependency issues in NestJS
- Nx instead of Turborepo (rejected): Turborepo is simpler and sufficient for 2 apps + 3 packages

---

## Decision 2: NestJS JWT Authentication with Refresh Token Rotation

**Decision**: Two Passport.js strategies — `jwt` (Bearer header, 15-minute access token) and `jwt-refresh` (HttpOnly cookie, 7-day refresh token with rotation). Refresh tokens stored as bcrypt hashes in a `RefreshToken` table. Global `JwtAuthGuard` + `RolesGuard` on bootstrap; per-route override via `@RequireRoles()` decorator.

**Rationale**: Storing refresh tokens as hashes in the database enables immediate revocation (logout, password reset, deactivation) and detects token theft via rotation — if an attacker uses a stolen refresh token, the legitimate user's next refresh attempt fails because the token was already rotated/revoked. HttpOnly cookies with `sameSite: 'strict'` and `path: '/api/auth'` protect against XSS (cookie not accessible to JS) and CSRF (SameSite prevents cross-origin submissions).

**Auth module structure**:
```
src/auth/
  strategies/
    jwt.strategy.ts           ← Validates Bearer access token
    jwt-refresh.strategy.ts   ← Validates HttpOnly refresh cookie
  guards/
    jwt-auth.guard.ts
    jwt-refresh.guard.ts
    roles.guard.ts            ← RBAC; reads @RequireRoles() metadata
  decorators/
    require-roles.decorator.ts
    current-user.decorator.ts
  auth.service.ts             ← Login, refresh (rotation), logout, password reset
  auth.controller.ts          ← /auth/login, /auth/refresh, /auth/logout
```

**Token settings**:
- Access token: 15-minute expiry, signed with `JWT_SECRET`
- Refresh token: 7-day expiry, signed with `JWT_REFRESH_SECRET` (different secret), stored hashed
- Refresh cookie: `httpOnly: true, secure: production, sameSite: 'strict', path: '/api/auth'`
- Cleanup: Revoked and expired tokens deleted nightly via BullMQ cron

**Extra Prisma models required** (not in original data model):
- `RefreshToken` — tokenHash, userId, isRevoked, expiresAt, issuedAt, rotatedAt
- `PasswordResetToken` — tokenHash, userId, isUsed, expiresAt

**Password reset flow**: Super Admin creates user → user receives invitation email with 24-hour link → link contains raw token (stored as bcrypt hash in DB) → user sets password → token marked used + all refresh tokens revoked.

**RBAC strategy**: `JwtAuthGuard` applied globally in `main.ts`. `RolesGuard` also global, reads `@RequireRoles(UserRole.SUPER_ADMIN)` metadata. Routes without `@RequireRoles` are accessible to any authenticated user. Login and refresh endpoints exempt via `@Public()` decorator that sets skip-auth metadata.

**Alternatives considered**:
- Sessions with Redis (rejected): JWT is stateless on access token checks; refresh token DB storage gives revocation capability without full session management
- Opaque tokens (rejected): JWT allows embedding user role + id in the access token payload, reducing DB lookups on most requests
- Auth0/Clerk (rejected): Internal tool; self-hosted auth reduces cost and keeps user data internal

---

## Decision 3: @dnd-kit Kanban with TanStack Query Optimistic Updates

**Decision**: `@dnd-kit/core` + `@dnd-kit/sortable` for drag-and-drop. TanStack Query v5 `useMutation` with `onMutate` (snapshot + optimistic update) / `onError` (rollback) / `onSuccess` (server reconciliation). Two separate API endpoints for cross-column move vs same-column reorder. All dnd-kit components are `'use client'` boundaries.

**Rationale**: Optimistic updates are essential for Kanban to feel responsive. `onMutate` fires before the API call, immediately updates the local task list, and saves a snapshot for rollback. If the server returns an error, `onError` restores the previous state and shows a toast. For a small team (10-30 users), last-write-wins on concurrent moves is acceptable (confirmed in spec clarifications) — the `TaskStatusHistory` table preserves the full audit trail regardless.

**Two-endpoint split**:
- `PATCH /api/v1/tasks/:id/move` — cross-column (status change + position). Creates `TaskStatusHistory` record. Heavier: includes status validation and audit write.
- `PATCH /api/v1/tasks/:id/reorder` — same-column (position only). Lighter: no status change, no audit record needed.

**Position update strategy**: Backend uses a Prisma `$transaction` to bulk-update all position integers in the affected column after a move. Cards are re-numbered sequentially (0, 1, 2…) within each column on every move — avoids fragmentation without needing floating-point positions.

**Next.js 14 App Router boundaries**:
- Page route (`page.tsx`) — Server Component: fetches project auth, passes minimal props
- `KanbanBoard` — `'use client'`: contains `DndContext`, TanStack Query hooks, all state
- `KanbanColumn` — `'use client'`: `useDroppable`, `SortableContext`
- `KanbanCard` — `'use client'`: `useSortable`, drag handle

**Collision detection**: `closestCorners` algorithm suits a vertical card-in-column layout better than `closestCenter` for Kanban boards.

**DragOverlay**: Renders a ghost card during drag in a portal (no layout shift), separate from the sortable list — this is the recommended @dnd-kit pattern for Kanban.

**Alternatives considered**:
- React Beautiful DnD (rejected): Archived in 2023, no React 18 support, known accessibility gaps
- Pragmatic Drag and Drop (Atlassian, rejected): Less community adoption in Next.js ecosystem; @dnd-kit is the current community standard
- Native HTML5 drag-and-drop API (rejected): Poor touch support, no keyboard accessibility, complex custom implementation

---

## Non-Research Decisions (From Requirements Doc + Constitution)

These were pre-decided by the requirements document and required no active research:

| Area | Decision | Source |
|------|----------|--------|
| Backend framework | NestJS 10 + TypeScript | requirements.md |
| Frontend framework | Next.js 14 (App Router) + TypeScript | requirements.md |
| ORM | Prisma 5 + PostgreSQL | requirements.md |
| Cache / Jobs | Redis + BullMQ | requirements.md |
| Real-time | NestJS SSE module | requirements.md |
| File storage | AWS S3 presigned URLs | requirements.md + constitution |
| Email | AWS SES + React Email | requirements.md |
| Infrastructure | AWS ECS Fargate + RDS + ElastiCache (ap-southeast-1) | requirements.md |
| IaC | Terraform | requirements.md |
| CI/CD | GitHub Actions (90% coverage gate) | requirements.md + constitution |
| Testing | Vitest (unit/integration) + Playwright (E2E) | requirements.md + constitution |
| UI components | shadcn/ui + Tailwind CSS | requirements.md + design-system.md |
| Drag-and-drop | @dnd-kit/core + @dnd-kit/sortable | requirements.md |
| State management | TanStack Query v5 + Zustand | requirements.md |
| Forms | React Hook Form + Zod | requirements.md + constitution |
| Icons | Lucide React | constitution |
| Charts | Recharts | requirements.md |
| TypeScript mode | Strict — no `any` without justification | constitution |
| Currency arithmetic | Decimal (not float) | constitution |
| Soft deletes | All business records — no hard delete | constitution |

---

## Performance Targets (from Constitution)

- API read endpoints: p95 < 500ms
- API write endpoints: p95 < 1000ms
- Frontend initial JS bundle: < 200KB gzipped (code-split aggressively)
- Database queries: No N+1 — use Prisma `include`/`select` for eager loading
- Images: WebP format with responsive `srcset`

## Scale Targets (from spec clarifications)

- Users: 10–30 total; up to 20 concurrent
- Availability: Business hours Mon–Fri 9AM–6PM MYT; no formal SLA
- Platform: Desktop-first, min 1280px viewport
