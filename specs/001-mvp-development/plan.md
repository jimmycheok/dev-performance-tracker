# Implementation Plan: Developer Performance Tracker — MVP Phase 1

**Branch**: `001-mvp-development` | **Date**: 2026-03-31 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-mvp-development/spec.md`

---

## Summary

Phase 1 delivers the foundational core of the Developer Performance Tracker: authentication and role-based access, project and team management, a Kanban task board with drag-and-drop, and time logging with a live timer. The system is built as a Turborepo monorepo housing a NestJS 10 API (deployed to AWS ECS Fargate) and a Next.js 14 web app, backed by PostgreSQL (Prisma ORM), Redis (BullMQ jobs + caching), and AWS S3 (file uploads). The frontend is a desktop-first dark-mode internal tool built with shadcn/ui and Tailwind CSS.

---

## Technical Context

**Language/Version**: TypeScript 5.3+ throughout — strict mode, no `any` without justification. Node.js 20 LTS.

**Primary Dependencies**:

| Layer | Package | Version |
|-------|---------|---------|
| Monorepo | Turborepo + pnpm workspaces | turbo@2, pnpm@9 |
| Backend | NestJS | ^10.0 |
| Backend auth | @nestjs/passport, passport-jwt, @nestjs/jwt | latest |
| Backend ORM | Prisma | ^5.7 |
| Backend jobs | BullMQ | ^5.0 |
| Backend real-time | NestJS SSE module (built-in) | — |
| Backend email | @nestjs-modules/mailer + React Email + AWS SES | latest |
| Frontend | Next.js (App Router) | ^14.0 |
| Frontend UI | shadcn/ui + Tailwind CSS | latest |
| Frontend dnd | @dnd-kit/core + @dnd-kit/sortable | ^6.0 |
| Frontend state | @tanstack/react-query | ^5.0 |
| Frontend state | zustand | ^4.0 |
| Frontend forms | react-hook-form + zod | latest |
| Frontend icons | lucide-react | latest |
| Frontend charts | recharts | ^2.0 |
| Shared types | @dpt/database (types only), @dpt/shared | workspace |
| Testing | vitest, @playwright/test | latest |
| Infra | Terraform, Docker, GitHub Actions | — |

**Storage**: PostgreSQL 15 (AWS RDS, ap-southeast-1) as primary; Redis 7 (AWS ElastiCache) for BullMQ queues and session data.

**Testing**: Vitest for unit and integration tests (real test DB, no mocks); Playwright for E2E (desktop + tablet viewports, Chromium + Firefox in CI, Page Object Model pattern). Minimum 90% coverage enforced by GitHub Actions CI gate — PRs that drop below are auto-rejected.

**Target Platform**: AWS ECS Fargate (ap-southeast-1). API on one Fargate service, web on another (or Vercel). PostgreSQL on RDS, Redis on ElastiCache. S3 for file storage. SES for email. Secrets Manager for secrets. Terraform manages all infrastructure.

**Performance Goals**:
- API read endpoints: p95 < 500ms
- API write endpoints: p95 < 1000ms
- Frontend initial JS: < 200KB gzipped
- Kanban drag visual response: < 200ms (optimistic UI)

**Constraints**:
- Desktop-first, minimum 1280px viewport; no mobile for MVP
- Dark mode only for MVP
- Business hours availability (Mon–Fri, 9AM–6PM MYT); no formal SLA
- 10–30 users, up to 20 concurrent — no horizontal scaling required for MVP
- All financial figures in MYR; Decimal arithmetic, never float
- Soft delete only — no hard delete of any business record

**Scale/Scope**: 10–30 internal users. 4 NestJS modules in Phase 1. ~20 API endpoints. Estimated 12–15 frontend pages/views. Phase 1 only — Phases 2–5 are out of scope.

---

## Constitution Check

*GATE: Must pass before implementation. Re-check after Phase 1 design.*

| Gate | Status | Notes |
|------|--------|-------|
| **Spec Before Code** | ✅ PASS | spec.md + clarifications + design-system.md complete before plan |
| **TypeScript strict mode** | ✅ PASS | Configured in root tsconfig; `"strict": true`, no `any` |
| **No mock DB in integration tests** | ✅ PASS | Vitest integration tests run against a real test PostgreSQL database with seeded data |
| **No unhandled promise rejections** | ✅ PASS | All async functions require error handling; NestJS global exception filter |
| **JWT + RBAC on every API route** | ✅ PASS | Global `JwtAuthGuard` + `RolesGuard` in `main.ts`; per-route `@RequireRoles()` |
| **Input validation at boundaries** | ✅ PASS | Zod schemas in Next.js forms; NestJS DTOs with class-validator + class-transformer |
| **No raw SQL** | ✅ PASS | Prisma parameterized queries only; no `$queryRaw` without security review |
| **No PII in logs** | ✅ PASS | Pino structured logger; never log email, passwordHash, token values |
| **Soft delete only** | ✅ PASS | `isArchived` flag on Project, TimeEntry; `isRevoked` on RefreshToken — no hard deletes for business records |
| **Auditability** | ✅ PASS | TaskStatusHistory (immutable); AuditLog schema reserved in Prisma for Phase 4 |
| **Decimal arithmetic for currency** | ✅ PASS | `Decimal` type in Prisma for `budget` and `price` fields |
| **File uploads via S3** | ✅ PASS | Presigned S3 PUT URLs; files never stored on server |
| **Background jobs via BullMQ** | ✅ PASS | 8-hour timer alert uses BullMQ; no `setTimeout` for deferred work |
| **E2E tests with Playwright** | ✅ PASS | Mandatory per constitution; covers auth, projects, Kanban, time logging |
| **90% coverage gate** | ✅ PASS | GitHub Actions CI rejects PRs below 90% |
| **OpenAPI documentation** | ✅ PASS | `@nestjs/swagger` decorators on all endpoints |
| **No secrets in .env committed** | ✅ PASS | AWS Secrets Manager in production; `.env.local` gitignored |
| **CORS whitelist** | ✅ PASS | Explicit origin whitelist in `main.ts`; no wildcard `*` |
| **Rate limiting** | ✅ PASS | `@nestjs/throttler` on all public endpoints (login, forgot-password) |
| **Monorepo complexity** | ✅ JUSTIFIED | 2 apps (api + web) + 3 packages (database, shared, config). Justified by independent deployment, separate Docker images, and shared TypeScript types across services. This is the minimal viable structure for the DPT architecture. |

---

## Phase 0.5: Design System Integration ✅

design-system.md exists. Design decisions integrated into Technical Context above.

| Design Decision | Integration |
|----------------|-------------|
| shadcn/ui (minimal) + Tailwind CSS | Added to Primary Dependencies |
| Inter + JetBrains Mono (Google Fonts) | Note in Constraints; load in `apps/web/app/layout.tsx` |
| Dark mode class-based (`<html class="dark">`) | Tailwind config `darkMode: 'class'`; set globally |
| Zinc/Blue color tokens | `tailwind.config.ts` extension + `globals.css` CSS variables |
| shadcn/ui `init` with Zinc base | Run during web app setup |
| Lucide React icons | Already in constitution; confirmed in design-system.md |
| Recharts for CTO Dashboard | Phase 4 scope; stub in packages now |

---

## Project Structure

### Documentation (this feature)

```text
specs/001-mvp-development/
├── spec.md              ✅ Feature specification
├── plan.md              ✅ This file
├── research.md          ✅ Phase 0 research findings
├── design-system.md     ✅ Visual design decisions
├── data-model.md        ✅ Phase 1 Prisma schema
├── quickstart.md        ✅ Local dev setup
├── contracts/           ✅ REST API contracts
│   ├── auth.md
│   ├── users.md
│   ├── projects.md
│   ├── tasks.md
│   └── time-logging.md
├── checklists/
│   └── requirements.md  ✅ Spec quality checklist
└── tasks.md             ⏳ Phase 2 output (/speckit.tasks)
```

### Source Code (repository root)

```text
appbay-task-tracker/                    ← Turborepo monorepo root
├── apps/
│   ├── api/                            ← NestJS 10 backend (ECS Fargate)
│   │   ├── src/
│   │   │   ├── auth/                   ← JWT strategies, guards, decorators
│   │   │   │   ├── strategies/
│   │   │   │   │   ├── jwt.strategy.ts
│   │   │   │   │   └── jwt-refresh.strategy.ts
│   │   │   │   ├── guards/
│   │   │   │   │   ├── jwt-auth.guard.ts
│   │   │   │   │   ├── jwt-refresh.guard.ts
│   │   │   │   │   └── roles.guard.ts
│   │   │   │   ├── decorators/
│   │   │   │   │   ├── current-user.decorator.ts
│   │   │   │   │   ├── require-roles.decorator.ts
│   │   │   │   │   └── public.decorator.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.controller.ts
│   │   │   │   └── auth.module.ts
│   │   │   ├── users/                  ← User CRUD, profile management
│   │   │   │   ├── dto/
│   │   │   │   ├── users.service.ts
│   │   │   │   ├── users.controller.ts
│   │   │   │   └── users.module.ts
│   │   │   ├── projects/               ← Project CRUD, members, documents
│   │   │   │   ├── dto/
│   │   │   │   ├── projects.service.ts
│   │   │   │   ├── projects.controller.ts
│   │   │   │   └── projects.module.ts
│   │   │   ├── tasks/                  ← Task CRUD, Kanban moves, reorders
│   │   │   │   ├── dto/
│   │   │   │   ├── tasks.service.ts
│   │   │   │   ├── tasks.controller.ts
│   │   │   │   └── tasks.module.ts
│   │   │   ├── time-logging/           ← Timer control, manual entries, summaries
│   │   │   │   ├── dto/
│   │   │   │   ├── time-logging.service.ts
│   │   │   │   ├── time-logging.controller.ts
│   │   │   │   └── time-logging.module.ts
│   │   │   ├── storage/                ← AWS S3 presigned URL service
│   │   │   │   ├── storage.service.ts
│   │   │   │   └── storage.module.ts
│   │   │   ├── email/                  ← AWS SES + React Email templates
│   │   │   │   ├── templates/
│   │   │   │   │   ├── invitation.tsx
│   │   │   │   │   ├── password-reset.tsx
│   │   │   │   │   └── timer-alert.tsx
│   │   │   │   ├── email.service.ts
│   │   │   │   └── email.module.ts
│   │   │   ├── jobs/                   ← BullMQ queue definitions + processors
│   │   │   │   ├── timer-alert.processor.ts
│   │   │   │   └── jobs.module.ts
│   │   │   ├── prisma/                 ← PrismaService singleton
│   │   │   │   ├── prisma.service.ts
│   │   │   │   └── prisma.module.ts
│   │   │   ├── common/                 ← Shared pipes, interceptors, filters
│   │   │   │   ├── filters/
│   │   │   │   │   └── http-exception.filter.ts
│   │   │   │   ├── interceptors/
│   │   │   │   │   └── response-envelope.interceptor.ts
│   │   │   │   └── pipes/
│   │   │   │       └── zod-validation.pipe.ts
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── test/
│   │   │   ├── fixtures/               ← Seed data for integration tests
│   │   │   ├── integration/            ← Real DB integration tests
│   │   │   └── unit/                   ← Service unit tests
│   │   ├── Dockerfile
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── web/                            ← Next.js 14 App Router frontend (ECS Fargate)
│       ├── app/
│       │   ├── (auth)/                 ← Unauthenticated routes
│       │   │   ├── login/
│       │   │   │   └── page.tsx
│       │   │   └── forgot-password/
│       │   │       └── page.tsx
│       │   ├── (app)/                  ← Authenticated layout (sidebar + nav)
│       │   │   ├── layout.tsx          ← AppShell with sidebar, top nav, timer
│       │   │   ├── page.tsx            ← Root redirect to /projects
│       │   │   ├── projects/
│       │   │   │   ├── page.tsx        ← Project list
│       │   │   │   └── [id]/
│       │   │   │       ├── layout.tsx  ← Project sub-nav tabs
│       │   │   │       ├── page.tsx    ← Project overview
│       │   │   │       ├── kanban/
│       │   │   │       │   └── page.tsx
│       │   │   │       └── time/
│       │   │   │           └── page.tsx
│       │   │   ├── users/
│       │   │   │   └── page.tsx        ← User management (Super Admin only)
│       │   │   └── profile/
│       │   │       └── page.tsx
│       │   ├── layout.tsx              ← Root layout: fonts, providers, dark mode
│       │   └── globals.css             ← CSS variables + Tailwind base
│       ├── components/
│       │   └── ui/                     ← shadcn/ui base components (do not edit)
│       ├── features/                   ← Feature-scoped modules
│       │   ├── auth/
│       │   │   ├── components/         ← LoginForm, ForgotPasswordForm
│       │   │   └── hooks/              ← useLogin, useLogout
│       │   ├── projects/
│       │   │   ├── components/         ← ProjectCard, ProjectForm, MemberList
│       │   │   └── hooks/              ← useProjects, useProject, useProjectMembers
│       │   ├── kanban/
│       │   │   ├── components/         ← KanbanBoard, KanbanColumn, KanbanCard
│       │   │   └── hooks/              ← useTaskMove, useReorderTask
│       │   ├── tasks/
│       │   │   ├── components/         ← TaskModal, TaskForm, PriorityBadge
│       │   │   └── hooks/              ← useTasks, useTask
│       │   └── time-logging/
│       │       ├── components/         ← TimerWidget, TimeEntryForm, TimeSummary
│       │       └── hooks/              ← useTimer, useTimeEntries
│       ├── lib/
│       │   ├── api-client.ts           ← Axios/fetch wrapper with auth token refresh
│       │   ├── query-client.ts         ← TanStack Query client config
│       │   └── utils.ts
│       ├── hooks/                      ← Shared custom hooks
│       │   └── use-current-user.ts
│       ├── providers/                  ← React context providers
│       │   └── query-provider.tsx      ← TanStack Query + React
│       ├── store/                      ← Zustand stores
│       │   └── timer.store.ts          ← Active timer global state
│       ├── test/
│       │   ├── e2e/                    ← Playwright tests (Page Object Model)
│       │   │   ├── pages/              ← POM page objects
│       │   │   └── specs/              ← Test scenarios
│       │   └── unit/                   ← Vitest component tests
│       ├── tailwind.config.ts
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   ├── database/                       ← Prisma schema + type exports (no client)
│   │   ├── prisma/
│   │   │   ├── schema.prisma           ← Canonical schema for all phases
│   │   │   └── migrations/
│   │   ├── src/
│   │   │   └── index.ts                ← Re-exports Prisma types only
│   │   └── package.json
│   ├── shared/                         ← TypeScript types/enums for api+web
│   │   ├── src/
│   │   │   ├── enums.ts                ← UserRole, ProjectStatus, TaskStatus, etc.
│   │   │   ├── types.ts                ← Shared response/request shapes
│   │   │   └── index.ts
│   │   └── package.json
│   └── config/                         ← Shared tooling config
│       ├── eslint/
│       │   └── index.js
│       ├── typescript/
│       │   └── base.json
│       └── package.json
│
├── .github/
│   └── workflows/
│       ├── ci.yml                      ← Lint, type-check, test (90% gate)
│       └── deploy.yml                  ← Build + push ECR + ECS deploy
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
└── .env.example
```

**Structure Decision**: Option 2 (Web application) — Turborepo monorepo with two deployable apps (`apps/api` NestJS, `apps/web` Next.js) and three shared packages. This is the minimum viable structure for DPT: API and web need independent Docker images and deployment pipelines. The `packages/database` pattern solves type sharing without shipping Prisma client to the browser.

---

## Complexity Tracking

| Decision | Why Needed | Simpler Alternative Rejected Because |
|----------|-----------|-------------------------------------|
| Turborepo monorepo (2 apps) | API and web are deployed independently to ECS Fargate as separate Docker images; they share TypeScript types | A single Next.js full-stack app would co-locate API in Next.js route handlers, but NestJS is specified in requirements for its module system, RBAC guards, and BullMQ integration |
| RefreshToken table in DB | Enables immediate revocation on logout, deactivation, or password reset; detects token theft via rotation | Stateless JWTs alone cannot be revoked — a deactivated user could continue using the API until their access token expires (15 min gap is acceptable risk, but logout would be non-functional) |
| Separate `PATCH /tasks/:id/move` and `PATCH /tasks/:id/reorder` endpoints | Move creates TaskStatusHistory (audit record + status change); reorder is position-only with no audit need — keeping them separate avoids conditional logic on the server | A single endpoint with conditional server logic would work, but makes the audit trail less explicit and adds unnecessary DB writes on simple reorders |

---

## Implementation Phases

### Phase 1.0 — Foundation & Auth (Prerequisite for everything)

**Deliverables**:
- Turborepo monorepo scaffold with `apps/api`, `apps/web`, `packages/database`, `packages/shared`, `packages/config`
- Prisma schema with all Phase 1 entities + stubs for Phase 4 (AuditLog)
- Initial database migration
- Docker Compose for local dev (postgres + redis)
- NestJS `AuthModule` with JWT access + refresh token rotation, `RolesGuard`, `@RequireRoles()` decorator
- Login, logout, refresh, forgot-password, reset-password endpoints
- Next.js login page + forgot-password page
- Session-aware API client with automatic token refresh

**Acceptance**: A Super Admin can log in, receive a token, hit a protected endpoint, and the token auto-refreshes. Logout revokes the session immediately.

---

### Phase 1.1 — User Management

**Deliverables**:
- NestJS `UsersModule`: CRUD + role assignment (Super Admin only) + deactivate/reactivate
- User invitation email (SES + React Email) with 24-hour password setup link
- Profile endpoints: GET /users/me, PATCH /users/me, POST /users/me/avatar (S3 presigned URL)
- Next.js: User management page (Super Admin), Profile settings page
- Avatar upload flow (presigned S3 PUT → upload from browser → confirm URL)

**Acceptance**: Super Admin creates a user → user receives email → user sets password → user logs in with correct role restrictions applied.

---

### Phase 1.2 — Project Management

**Deliverables**:
- NestJS `ProjectsModule`: project CRUD (Super Admin), assign Project Lead, add/remove members, status transitions, archive
- Supporting document upload (S3 presigned URL, 50MB limit, allowed MIME types enforced)
- Worth badge on all project views
- Next.js: Projects list page, project creation form, project overview page, member management
- Budget burn calculation (totalLoggedHours × billable rate placeholder — not in Phase 1; use time entry sum)

**Acceptance**: Super Admin creates a project with all fields, assigns a Project Lead, adds developers. Project Lead can view the project but cannot create other projects. Developer sees only assigned projects.

---

### Phase 1.3 — Kanban Task Board

**Deliverables**:
- NestJS `TasksModule`: task CRUD, `PATCH /tasks/:id/move` (cross-column with TaskStatusHistory), `PATCH /tasks/:id/reorder` (same-column position with Prisma `$transaction` bulk update)
- Next.js: KanbanBoard with `@dnd-kit/core` + `@dnd-kit/sortable`, optimistic UI via TanStack Query `useMutation` with `onMutate`/`onError`/`onSuccess`, DragOverlay ghost card
- Task detail modal (all fields + time logged)
- Inline task creation per column
- Board filters: assignee, priority, tag, date range
- Project toggle for Project Lead (multi-project view)

**Acceptance**: Cards drag between columns instantly (optimistic). Server syncs within 2 seconds. Failed moves revert with toast error. TaskStatusHistory records every move with actor + timestamp.

---

### Phase 1.4 — Time Logging

**Deliverables**:
- NestJS `TimeLoggingModule`: active timer CRUD (one per user), manual time entry CRUD, weekly summary, overlap prevention, 7-day edit window enforcement, BullMQ job for 8-hour alert
- SSE endpoint for real-time timer tick (optional — frontend timer can be client-side with server sync on stop)
- Next.js: Global timer widget in top nav (Zustand store + polling), time entry list + form per project, weekly summary view

**Acceptance**: Developer starts timer, elapsed time shows in nav. Starting a new timer stops the previous. Stopping creates a time entry. Manual entry rejects overlapping ranges. 8-hour alert fires. Time entries lock after 7 days.

---

### CI/CD & Infrastructure

- `Dockerfile` for `apps/api` and `apps/web` (multi-stage builds)
- GitHub Actions `ci.yml`: lint + type-check + test (Vitest unit/integration + Playwright E2E) — gate at 90% coverage
- GitHub Actions `deploy.yml`: build Docker images → push to AWS ECR → update ECS Fargate task definition
- Terraform: ECS cluster, RDS PostgreSQL, ElastiCache Redis, S3 bucket, SES domain verification, Secrets Manager secrets, IAM roles
- Local Docker Compose: postgres:15, redis:7

---

## Key Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Refresh token cookie blocked by browser (SameSite: strict) | Auth fails on Safari or cross-origin deploys | Test with HTTPS locally via mkcert; set `sameSite: 'lax'` if API + web are on different domains |
| @dnd-kit hydration mismatch in Next.js 14 App Router | Kanban board flickers or crashes on load | All dnd-kit components are `'use client'`; use `useIsClient` hook to defer dnd render until hydrated |
| Prisma $transaction timeout on large column reorders | Drag fails silently for boards with many cards | Limit position re-numbering to affected range (cards between old and new position only); add 5-second transaction timeout |
| S3 presigned URL CORS rejection | File upload fails in browser | Configure S3 bucket CORS policy for web origin; test before Phase 1.2 demo |
| BullMQ timer alert fires after timer already stopped | Developer receives spurious alert | Job payload includes timer start timestamp; processor checks `ActiveTimer` exists before sending |
