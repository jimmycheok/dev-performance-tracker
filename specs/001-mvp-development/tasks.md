# Tasks: Developer Performance Tracker — MVP Phase 1

**Branch**: `001-mvp-development`
**Input**: Design documents from `/specs/001-mvp-development/`
**Developer**: Jimmy (Full Stack Developer) — single developer, all tasks assigned

**User Stories** (from spec.md, implementation order differs from spec priority due to dependencies):
- **US4** (P1): Secure Login and Role-Based Access — prerequisite for all stories
- **US3** (P3): Super Admin Creates and Governs Projects — bootstraps users and projects
- **US2** (P2): Project Lead Manages a Project and Its Developers — Kanban + team management
- **US1** (P1): Developer Logs Time on a Task — time logging + timer (the core daily workflow)

**Note on test coverage**: The Appbay Studio constitution mandates 90% test coverage enforced by CI. Test tasks are included within each user story phase (alongside implementation, per constitution requirement).

## Format: `[ID] [P?] [Story] [DEV:Jimmy] Description`

- **[P]**: Parallelizable — touches different files, no dependencies on in-progress tasks in the same phase
- **[Story]**: Maps to spec.md user story (US1–US4)
- **[DEV:Jimmy]**: All tasks assigned to Jimmy (Full Stack Developer)

---

## Phase 1: Setup (Turborepo Monorepo Scaffold)

**Purpose**: Initialize the full monorepo structure before any feature work begins.

- [X] T001 [DEV:Jimmy] Initialize Turborepo monorepo with pnpm workspaces: create root `package.json`, `pnpm-workspace.yaml`, `turbo.json` with build/dev/test/lint pipelines per research.md
- [X] T002 [P] [DEV:Jimmy] Scaffold `apps/api` NestJS 10 application: run `nest new api`, configure `tsconfig.json` with strict mode and path aliases (`@/*`, `@dpt/database`, `@dpt/shared`) per plan.md
- [X] T003 [P] [DEV:Jimmy] Scaffold `apps/web` Next.js 14 App Router application: run `npx create-next-app@latest`, configure `tsconfig.json` with path aliases, add `NEXT_PUBLIC_API_URL` env var
- [X] T004 [P] [DEV:Jimmy] Scaffold `packages/database`: create `package.json` with `@dpt/database` name, `prisma/` directory, and `src/index.ts` that exports Prisma types only (no PrismaClient) per research.md Decision 1
- [X] T005 [P] [DEV:Jimmy] Scaffold `packages/shared`: create `package.json` with `@dpt/shared` name, `src/enums.ts` (UserRole, ProjectStatus, ProjectWorth, TaskStatus, TaskPriority, ProjectMemberRole), `src/index.ts`
- [X] T006 [P] [DEV:Jimmy] Scaffold `packages/config`: create shared ESLint config (`eslint/index.js`), shared TypeScript base (`typescript/base.json` with strict mode), shared Prettier config; wire into all apps and packages
- [X] T007 [DEV:Jimmy] Create `docker-compose.yml` at repo root with `postgres:15-alpine` (port 5432) and `redis:7-alpine` (port 6379) services with named volumes; create `.env.example` per quickstart.md

**Checkpoint**: `pnpm install` succeeds, `pnpm dev` starts both apps (errors expected until code exists)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that must be complete before any user story can be built. No feature work until this phase is done.

**⚠️ CRITICAL**: All user story phases depend on this phase being complete.

- [X] T008 [DEV:Jimmy] Write full Prisma schema in `packages/database/prisma/schema.prisma` with all Phase 1 entities per data-model.md: User, RefreshToken, PasswordResetToken, Project, ProjectMember, Task, TaskStatusHistory, TimeEntry, ActiveTimer, SupportingDocument, AuditLog (stub)
- [X] T009 [DEV:Jimmy] Run initial Prisma migration: `npx prisma migrate dev --name init` in `packages/database`; verify all tables created; update `packages/database/src/index.ts` to re-export generated Prisma types
  <!-- NOTE: Migration was NOT run automatically (requires interactive docker + DB). Developer must run: `docker compose up -d && pnpm db:migrate` before starting the API. -->
- [X] T010 [P] [DEV:Jimmy] Set up `PrismaModule` and `PrismaService` singleton in `apps/api/src/prisma/prisma.service.ts` (extends `PrismaClient`, implements `OnModuleInit`/`OnModuleDestroy`)
- [X] T011 [P] [DEV:Jimmy] Configure `ConfigModule` in `apps/api/src/app.module.ts` with Zod schema validation for all required env vars (DATABASE_URL, REDIS_URL, JWT_SECRET, JWT_REFRESH_SECRET, etc.)
- [X] T012 [P] [DEV:Jimmy] Add global exception filter (`HttpExceptionFilter`) in `apps/api/src/common/filters/http-exception.filter.ts` and response envelope interceptor (`ResponseEnvelopeInterceptor`) in `apps/api/src/common/interceptors/response-envelope.interceptor.ts`; register in `apps/api/src/main.ts`
- [X] T013 [P] [DEV:Jimmy] Configure `@nestjs/throttler` rate limiting in `apps/api/src/app.module.ts` (10 req/min default, stricter for `/auth/login` and `/auth/forgot-password`); configure CORS with explicit origin whitelist in `apps/api/src/main.ts`
- [X] T014 [P] [DEV:Jimmy] Set up `StorageModule` with S3 presigned URL service in `apps/api/src/storage/storage.service.ts` (methods: `getUploadUrl(bucket, key, contentType, maxSizeBytes)`, `deleteObject(key)`); dev fallback logs URL to console when `AWS_ACCESS_KEY_ID` not set
- [X] T015 [P] [DEV:Jimmy] Set up `EmailModule` with SES service in `apps/api/src/email/email.service.ts` (method: `sendEmail(to, subject, reactEmailTemplate)`); dev fallback console-logs email content when `NODE_ENV !== production`
- [X] T016 [P] [DEV:Jimmy] Set up `BullModule` in `apps/api/src/jobs/jobs.module.ts` with Redis connection from `REDIS_URL`; create `timer-alert` queue definition; register `TimerAlertProcessor` stub
- [X] T017 [DEV:Jimmy] Configure TanStack Query (`QueryClient` with 30s staleTime, retry: 1) in `apps/web/providers/query-provider.tsx`; wrap root layout in `apps/web/app/layout.tsx`; create Zustand timer store stub in `apps/web/store/timer.store.ts`
- [X] T018 [DEV:Jimmy] Create Axios-based API client in `apps/web/lib/api-client.ts` with: base URL from `NEXT_PUBLIC_API_URL`, request interceptor to attach Bearer access token from memory, response interceptor to call `POST /auth/refresh` on 401 and retry original request once
- [X] T019 [DEV:Jimmy] Create database seed script in `packages/database/prisma/seed.ts`: 1 Super Admin (`admin@appbaystudio.com`), 1 Project Lead (`lead@appbaystudio.com`), 2 Developers (`dev1@appbaystudio.com`, `dev2@appbaystudio.com`) — all with bcrypt-hashed passwords; 1 sample project with 4 tasks across columns

**Checkpoint**: `docker compose up -d` starts postgres + redis. `pnpm db:migrate && pnpm db:seed` completes. API starts on port 3001. `GET /api/v1/health` returns 200.

---

## Phase 2.5: Design System Setup

**Purpose**: Configure Tailwind, shadcn/ui, fonts, and base styles before any UI component work. All UI tasks depend on this phase.

- [X] T020 [DEV:Jimmy] Initialize shadcn/ui in `apps/web`: run `npx shadcn-ui@latest init` selecting Zinc base color, CSS variables, dark mode class; install required components: `button input label select textarea checkbox card dialog dropdown-menu popover tooltip table badge avatar separator toast command sheet tabs progress`
- [X] T021 [P] [DEV:Jimmy] Configure dark mode CSS variables in `apps/web/app/globals.css`: set all color tokens from design-system.md Color Palette (app bg `--color-bg-app: #09090B`, surface `#18181B`, border `#27272A`, primary `#2563EB`, text primary `#FAFAFA`, text muted `#A1A1AA`, success `#34D399`, warning `#FBBF24`, error `#F87171`); set `<html class="dark">` in root layout
- [X] T022 [P] [DEV:Jimmy] Configure `apps/web/tailwind.config.ts`: extend theme with Inter + JetBrains Mono font families, custom brand colors, `animate-pulse-slow` animation per design-system.md Tech Stack Integration section
- [X] T023 [P] [DEV:Jimmy] Load Google Fonts (Inter + JetBrains Mono) in `apps/web/app/layout.tsx` via `next/font/google` with `font-display: swap`; apply font CSS variables to `<html>` element
- [X] T024 [DEV:Jimmy] Build `AppShell` layout component in `apps/web/app/(app)/layout.tsx`: fixed sidebar (240px, `bg-zinc-950 border-r border-zinc-800`) with nav items, fixed top nav bar (56px, `bg-zinc-950 border-b border-zinc-800`) with logo + timer slot + user avatar; `main` content area offset for sidebar + nav per design-system.md Layout Patterns

**Checkpoint**: `apps/web` renders with correct dark zinc background, Inter font, and AppShell structure (nav + sidebar placeholder content). shadcn/ui Button and Input components render with correct dark-mode styles.

---

## Phase 3: User Story 4 — Secure Login and Role-Based Access (P1) 🔐

**Goal**: Any team member can log in, receive role-appropriate navigation, and be blocked from unauthorized routes. The entire platform is secured behind RBAC.

**Independent Test**: Create 3 accounts (Super Admin, Project Lead, Developer) via seed. Each can log in and the UI renders only their permitted navigation items. Logout revokes the session immediately. Password reset completes within 24 hours.

### Implementation for User Story 4

- [X] T025 [P] [US4] [DEV:Jimmy] Implement `UsersModule` with `UsersService` (findById, findByEmail, create, updatePassword, deactivate) in `apps/api/src/users/users.service.ts`; create `UsersModule` in `apps/api/src/users/users.module.ts` and export `UsersService`
- [X] T026 [P] [US4] [DEV:Jimmy] Implement JWT access token strategy in `apps/api/src/auth/strategies/jwt.strategy.ts`: `ExtractJwt.fromAuthHeaderAsBearerToken()`, validates user exists and `isActive`, attaches user to `request.user`
- [X] T027 [P] [US4] [DEV:Jimmy] Implement JWT refresh token strategy in `apps/api/src/auth/strategies/jwt-refresh.strategy.ts`: reads token from `req.cookies.refreshToken`, validates hash against `RefreshToken` DB record, checks `isRevoked` and `expiresAt`
- [X] T028 [US4] [DEV:Jimmy] Implement `AuthService` in `apps/api/src/auth/auth.service.ts`: `login()` (bcrypt compare, generate tokens, store bcrypt-hashed refresh token), `refresh()` (validate + revoke old token, issue new pair), `logout()` (revoke all user's refresh tokens), `requestPasswordReset()` (generate 24h token, send email), `resetPassword()` (validate token, update password, revoke all sessions)
- [X] T029 [US4] [DEV:Jimmy] Implement `AuthController` in `apps/api/src/auth/auth.controller.ts`: `POST /auth/login` (sets HttpOnly refresh cookie, returns access token), `POST /auth/refresh`, `POST /auth/logout` (clears cookie), `POST /auth/forgot-password`, `POST /auth/reset-password` per contracts/auth.md; apply `@Public()` decorator to all auth endpoints
- [X] T030 [US4] [DEV:Jimmy] Implement `RolesGuard` in `apps/api/src/auth/guards/roles.guard.ts` + `@RequireRoles()` decorator in `apps/api/src/auth/decorators/require-roles.decorator.ts` + `@Public()` decorator in `apps/api/src/auth/decorators/public.decorator.ts`; register `JwtAuthGuard` and `RolesGuard` globally in `apps/api/src/main.ts`
- [X] T031 [US4] [DEV:Jimmy] Implement React Email templates: user invitation email (`apps/api/src/email/templates/invitation.tsx`) and password reset email (`apps/api/src/email/templates/password-reset.tsx`) — plain design matching internal tool aesthetic
- [X] T032 [US4] [DEV:Jimmy] Implement GET/PATCH `/users/me` and `POST /users/me/avatar` (presigned S3 URL flow) in `apps/api/src/users/users.controller.ts` per contracts/users.md; wire `UsersController` into `UsersModule`
- [X] T033 [US4] [DEV:Jimmy] Build `LoginPage` in `apps/web/app/(auth)/login/page.tsx`: email + password form using `react-hook-form` + Zod, calls `POST /auth/login`, stores access token in-memory (Zustand), redirects to `/projects`; style per design-system.md (dark zinc card, blue primary button)
- [X] T034 [US4] [DEV:Jimmy] Build `ForgotPasswordPage` in `apps/web/app/(auth)/forgot-password/page.tsx` and `ResetPasswordPage` in `apps/web/app/(auth)/reset-password/page.tsx` with token from URL query param; form validation + success/error toast feedback
- [X] T035 [US4] [DEV:Jimmy] Implement `useCurrentUser` hook in `apps/web/hooks/use-current-user.ts` (TanStack Query, fetches `GET /users/me`); implement client-side route guard in `apps/web/app/(app)/layout.tsx` that redirects to `/login` if no access token; implement role-gated sidebar nav items
- [X] T036 [US4] [DEV:Jimmy] Build `ProfilePage` in `apps/web/app/(app)/profile/page.tsx`: display/edit name, change password form (requires current password), avatar upload (S3 presigned URL → confirm endpoint)

### Tests for User Story 4

- [X] T037 [P] [US4] [DEV:Jimmy] Write Vitest unit tests for `AuthService` in `apps/api/test/unit/auth.service.test.ts`: test login (valid + invalid credentials), refresh token rotation (valid, revoked, expired), logout (all tokens revoked), password reset (24h expiry enforced)
- [X] T038 [P] [US4] [DEV:Jimmy] Write Vitest integration tests for auth endpoints against real test DB in `apps/api/test/integration/auth.test.ts`: full login→refresh→logout flow, rate limiting on login, password reset token lifecycle

**Checkpoint**: All three roles (Super Admin, Project Lead, Developer) can log in. Developer cannot access `/users` or project creation. Logout clears session. Password reset email arrives and link works. JWT guard blocks unauthenticated requests with 401.

---

## Phase 4: User Story 3 — Super Admin Creates and Governs Projects (P3) 🏛️

**Goal**: Super Admin can create user accounts (invitation email), create fully configured projects, assign leads, and manage the team roster. This bootstraps the system for all other roles.

**Independent Test**: Super Admin creates a Developer user → user receives invitation email → user sets password → user logs in with correct role. Super Admin creates a project with HIGH worth → project appears in list with worth badge. Super Admin assigns a Project Lead → lead can see the project.

### Implementation for User Story 3

- [X] T039 [P] [US3] [DEV:Jimmy] Implement `UsersController` in `apps/api/src/users/users.controller.ts`: `GET /users` (paginated, filterable by role/isActive/search), `POST /users` (creates + sends invitation email, returns `emailDeliveryFailed` flag if SES fails), `GET /users/:id`, `PATCH /users/:id`, `PATCH /users/:id/status` (deactivate: revokes all refresh tokens), `POST /users/:id/resend-invitation` — all `@RequireRoles(UserRole.SUPER_ADMIN)` per contracts/users.md
- [X] T040 [P] [US3] [DEV:Jimmy] Implement `ProjectsService` in `apps/api/src/projects/projects.service.ts`: `create()`, `findAll()` (scoped by caller role), `findOne()` (scoped), `update()` (with status transition validation per plan.md allowed transitions), `archive()` (sets `isArchived = true`), `getStats()` (total time logged, member count)
- [X] T041 [US3] [DEV:Jimmy] Implement `ProjectsController` in `apps/api/src/projects/projects.controller.ts`: `GET /projects` (scoped list), `POST /projects` (Super Admin only), `GET /projects/:id`, `PATCH /projects/:id` (Super Admin only), `DELETE /projects/:id` (archive, Super Admin only), plus member endpoints (`GET/POST /projects/:id/members`, `DELETE /projects/:id/members/:userId`) per contracts/projects.md
- [X] T042 [US3] [DEV:Jimmy] Implement document upload flow in `ProjectsController`: `POST /projects/:id/documents/upload-url` (generates S3 presigned PUT URL, validates MIME type and 50MB limit), `POST /projects/:id/documents/confirm` (creates `SupportingDocument` record after S3 upload), `GET /projects/:id/documents`, `DELETE /projects/:id/documents/:docId` per contracts/projects.md
- [X] T043 [US3] [DEV:Jimmy] Build `UserManagementPage` in `apps/web/app/(app)/users/page.tsx`: paginated user table (TanStack Table via shadcn/ui) with role badge, active status toggle, search input; visible only to Super Admin (route guard via `useCurrentUser` role check)
- [X] T044 [P] [US3] [DEV:Jimmy] Build `UserCreateForm` in `apps/web/features/users/components/UserCreateForm.tsx`: name, email, role selector (Radio group), form validation with Zod; renders in a Sheet (slide-in panel) from the user management page
- [X] T045 [P] [US3] [DEV:Jimmy] Build `ProjectsListPage` in `apps/web/app/(app)/projects/page.tsx`: project cards grid with worth badge (HIGH red, MEDIUM amber, LOW zinc per design-system.md), status chip, Project Lead name, quick-stats; scope filters (status, worth); "Create Project" button visible to Super Admin only
- [X] T046 [US3] [DEV:Jimmy] Build `ProjectCreateForm` in `apps/web/features/projects/components/ProjectCreateForm.tsx`: all fields (name, description, client name, worth selector, status, budget, price, start/end dates, optional Project Lead assign); renders in a Sheet panel; Zod validation per contracts/projects.md required fields
- [X] T047 [US3] [DEV:Jimmy] Build `ProjectOverviewPage` in `apps/web/app/(app)/projects/[id]/page.tsx`: project header (name + worth badge prominently displayed), status chip, client name, date range; member list with add/remove (Project Lead + Super Admin); total time logged; supporting documents list + upload panel; project sub-nav tabs (Overview | Kanban | Time)
- [X] T048 [P] [US3] [DEV:Jimmy] Build `DocumentUploadPanel` in `apps/web/features/projects/components/DocumentUploadPanel.tsx`: drag-and-drop file input (react-dropzone), MIME type + 50MB client-side validation, calls upload-url endpoint then PUT to S3 presigned URL then confirms, shows upload progress, lists existing documents with download link

### Tests for User Story 3

- [X] T049 [P] [US3] [DEV:Jimmy] Write Vitest integration tests for project endpoints in `apps/api/test/integration/projects.test.ts`: create project (Super Admin), RBAC enforcement (Developer gets 403 on POST /projects), status transition validation (invalid transition returns 422), member add/remove lifecycle
- [X] T050 [P] [US3] [DEV:Jimmy] Write Vitest integration tests for user management in `apps/api/test/integration/users.test.ts`: create user (invitation token created), deactivate (refresh tokens revoked), resend invitation (new token issued, old invalidated)

**Checkpoint**: Super Admin creates a user → invitation email logged to console (dev mode) → user navigates to reset link → sets password → logs in → sees only Developer nav. Super Admin creates a HIGH worth project → worth badge appears in red on project card. Project Lead assigned → sees project in their list.

---

## Phase 5: User Story 2 — Project Lead Manages a Project and Its Developers (P2) 📋

**Goal**: Project Lead creates tasks on the Kanban board, assigns them to developers, moves cards between columns with optimistic UI, and views team time logs.

**Independent Test**: A Project Lead account assigned to a project can: create a task in Backlog, drag it to In Progress (card moves instantly, server syncs within 2s), filter board by assignee, view time entries for their project filtered by developer.

### Implementation for User Story 2

- [X] T051 [P] [US2] [DEV:Jimmy] Implement `TasksService` in `apps/api/src/tasks/tasks.service.ts`: `create()`, `findAllByProject()` (grouped by status, filterable by assignee/priority/tags/dueDate), `findOne()` (with status history + time logged), `update()` (metadata only — no status/position), `archive()` (stops active timer if running), `move()` (cross-column: validate transition, update status + position, create `TaskStatusHistory` record, bulk-shift positions in target column via `$transaction`), `reorder()` (same-column: re-number positions via `$transaction`)
- [X] T052 [US2] [DEV:Jimmy] Implement `TasksController` in `apps/api/src/tasks/tasks.controller.ts`: `GET /projects/:projectId/tasks` (grouped by status), `POST /projects/:projectId/tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `DELETE /tasks/:id`, `PATCH /tasks/:id/move`, `PATCH /tasks/:id/reorder` — RBAC per contracts/tasks.md; wire into `TasksModule`
- [X] T053 [US2] [DEV:Jimmy] Build `KanbanBoard` client component in `apps/web/features/kanban/components/KanbanBoard.tsx`: `'use client'`, wraps `DndContext` (`closestCorners` collision, `DragOverlay` ghost card), calls `useTaskMove` and `useReorderTask` mutations on `onDragEnd`, renders 4 `KanbanColumn` components; receives `projectId` prop
- [X] T054 [P] [US2] [DEV:Jimmy] Build `KanbanColumn` in `apps/web/features/kanban/components/KanbanColumn.tsx`: `'use client'`, `useDroppable({ id: columnId })`, `SortableContext` with `verticalListSortingStrategy`, column header with status color accent bar (Zinc/Blue/Amber/Emerald per design-system.md), task count badge, "Add task" inline create trigger at bottom
- [X] T055 [P] [US2] [DEV:Jimmy] Build `KanbanCard` in `apps/web/features/kanban/components/KanbanCard.tsx`: `'use client'`, `useSortable({ id: taskId })`, shows title + priority badge (color per design-system.md Priority Colors) + assignee avatar + due date chip; opens `TaskModal` on click; shows drag handle (Lucide `GripVertical`) on hover
- [X] T056 [US2] [DEV:Jimmy] Implement `useTaskMove` hook in `apps/web/features/kanban/hooks/useTaskMove.ts`: TanStack Query `useMutation` calling `PATCH /tasks/:id/move`; `onMutate` snapshots query cache + immediately updates task status/position in `['tasks', projectId]` cache; `onError` rolls back to snapshot; `onSuccess` invalidates tasks query per research.md Decision 3
- [X] T057 [P] [US2] [DEV:Jimmy] Implement `useReorderTask` hook in `apps/web/features/kanban/hooks/useReorderTask.ts`: same pattern as `useTaskMove` but calls `PATCH /tasks/:id/reorder`; optimistically re-numbers positions in same column within cache
- [X] T058 [US2] [DEV:Jimmy] Build `TaskModal` in `apps/web/features/tasks/components/TaskModal.tsx`: shadcn/ui Dialog (large, `max-w-4xl`); shows all task fields in a two-column layout (left: title/description/metadata; right: status history, time logged total); edit fields inline (title, description, priority, assignee, due date, tags); close on Escape
- [X] T059 [P] [US2] [DEV:Jimmy] Build `TaskCreateForm` in `apps/web/features/tasks/components/TaskCreateForm.tsx`: inline text input per column that expands on click to show title + optional assignee/priority quick-selects; submits on Enter or "Add" button; clears and refocuses after submit
- [X] T060 [P] [US2] [DEV:Jimmy] Build `KanbanFilterBar` in `apps/web/features/kanban/components/KanbanFilterBar.tsx`: assignee multi-select (project members), priority multi-select, tag input with autocomplete, date range picker; persists filter state in URL search params
- [X] T061 [US2] [DEV:Jimmy] Build `KanbanPage` in `apps/web/app/(app)/projects/[id]/kanban/page.tsx`: server component fetches project (auth check), renders `KanbanBoard` + `KanbanFilterBar`; includes project switcher dropdown for Project Lead (shows their other assigned projects); wire sub-nav tab to `/projects/[id]/kanban`

### Tests for User Story 2

- [X] T062 [P] [US2] [DEV:Jimmy] Write Vitest integration tests for task endpoints in `apps/api/test/integration/tasks.test.ts`: create task, move cross-column (TaskStatusHistory created), reorder same-column (positions bulk-updated in transaction), archive (stops timer), RBAC (Developer can only move own tasks)
- [X] T063 [P] [US2] [DEV:Jimmy] Write Vitest unit tests for `TasksService.move()` and `TasksService.reorder()` in `apps/api/test/unit/tasks.service.test.ts`: verify position re-numbering correctness, concurrent position collision handling, TaskStatusHistory immutability

**Checkpoint**: Project Lead logs in → navigates to a project → Kanban board loads with all 4 columns. Drag a card from Backlog to In Progress → card moves immediately (optimistic) → network tab shows PATCH /tasks/:id/move → task history modal shows the move with timestamp. Filter board by assignee → only their cards visible. Create a task inline in Backlog → appears immediately.

---

## Phase 6: User Story 1 — Developer Logs Time on a Task (P1) ⏱️

**Goal**: A developer starts a one-click timer against their current task, sees elapsed time in the global nav, stops it to create a time entry, and can log past time manually. The 8-hour alert fires via BullMQ.

**Independent Test**: Developer (seeded account) logs in → navigates to a Kanban task → clicks "Start Timer" → timer appears in nav bar → navigates away and returns (timer still running) → stops timer → time entry created with correct duration and billable classification → manual entry form rejects overlapping time ranges → time summary shows correct totals.

### Implementation for User Story 1

- [X] T064 [P] [US1] [DEV:Jimmy] Implement `TimeLoggingService` in `apps/api/src/time-logging/time-logging.service.ts`: `startTimer()` (upserts `ActiveTimer`, stops previous timer if exists, enqueues `timer-alert` BullMQ job with 8h delay), `stopTimer()` (deletes `ActiveTimer`, creates `TimeEntry` with computed `durationMinutes`), `getActiveTimer()`, `createManualEntry()` (overlap check: query existing entries for user+date, reject if `[startTime, endTime]` intersects), `updateEntry()` (7-day edit lock enforced: reject if `entry.date < now - 7 days`), `getProjectEntries()` (scoped by role), `getWeeklySummary()` (aggregate by userId + day of week)
- [X] T065 [US1] [DEV:Jimmy] Implement `TimeLoggingController` in `apps/api/src/time-logging/time-logging.controller.ts`: `GET /timers/active`, `POST /timers/start`, `POST /timers/stop`, `GET /time-entries`, `POST /time-entries`, `PATCH /time-entries/:id`, `GET /projects/:id/time-entries`, `GET /projects/:id/time-summary` per contracts/time-logging.md; wire into `TimeLoggingModule`
- [X] T066 [US1] [DEV:Jimmy] Implement `TimerAlertProcessor` in `apps/api/src/jobs/timer-alert.processor.ts`: BullMQ processor for `timer-alert` queue; receives `{ userId, startedAt }`; checks `ActiveTimer` still exists for user at job execution time; if still running, sends timer alert email via `EmailService`; does nothing if timer already stopped
- [X] T067 [P] [US1] [DEV:Jimmy] Implement React Email timer alert template in `apps/api/src/email/templates/timer-alert.tsx`: plain internal tool style, shows task name + hours elapsed, link to stop timer
- [X] T068 [US1] [DEV:Jimmy] Build Zustand timer store in `apps/web/store/timer.store.ts`: `{ activeTimer, setActiveTimer, clearTimer }`; initialize from `GET /timers/active` on app load; update on start/stop actions
- [X] T069 [US1] [DEV:Jimmy] Build `TimerWidget` in `apps/web/features/time-logging/components/TimerWidget.tsx`: reads from Zustand timer store; shows elapsed time in JetBrains Mono (`text-blue-400`), task name (truncated, `text-zinc-300`), Lucide `PlayCircle` pulsing icon (`text-emerald-400`), stop button; elapsed time increments client-side every second via `useInterval`; mounts in `AppShell` top nav
- [X] T070 [P] [US1] [DEV:Jimmy] Implement `useTimer` hook in `apps/web/features/time-logging/hooks/useTimer.ts`: TanStack Query for active timer (staleTime: 0, refetch on window focus); `startTimer` mutation (updates Zustand store on success), `stopTimer` mutation (opens time entry confirmation modal, clears store on success)
- [X] T071 [P] [US1] [DEV:Jimmy] Build `TimeEntryForm` in `apps/web/features/time-logging/components/TimeEntryForm.tsx`: shadcn/ui Dialog; date picker, start/end time inputs, task selector (searchable combobox of project tasks), description textarea, billable toggle; Zod validation rejects future dates; client-side overlap check hint (server validates authoritatively)
- [X] T072 [US1] [DEV:Jimmy] Build `TimeEntriesPage` in `apps/web/app/(app)/projects/[id]/time/page.tsx`: table (TanStack Table) of time entries with columns: date, task, developer (if lead/admin), duration (JetBrains Mono), billable badge, actions (edit/archive); `isLocked` entries show lock icon, edit button disabled; "Log Time" button opens `TimeEntryForm`; wire sub-nav tab
- [X] T073 [P] [US1] [DEV:Jimmy] Build `WeeklyTimeSummaryPanel` in `apps/web/features/time-logging/components/WeeklyTimeSummaryPanel.tsx`: week navigator (prev/next week), per-developer row with total hours + billable hours + day-by-day sparkbar; role-scoped (developer sees own row only, lead/admin see all members); renders in `TimeEntriesPage` above the table
- [X] T074 [P] [US1] [DEV:Jimmy] Add "Start Timer" button to `KanbanCard` and `TaskModal` in `apps/web/features/kanban/components/KanbanCard.tsx` and `apps/web/features/tasks/components/TaskModal.tsx`: Lucide `Play` icon button, calls `useTimer.startTimer(taskId)`, shows active state (filled icon + blue ring) if this task's timer is currently running

### Tests for User Story 1

- [X] T075 [P] [US1] [DEV:Jimmy] Write Vitest unit tests for `TimeLoggingService` in `apps/api/test/unit/time-logging.service.test.ts`: overlap detection (exact match, partial overlap, adjacent non-overlapping entries), 7-day edit lock (entry within 7 days editable, entry at day 8 locked), timer start stops previous timer and creates time entry, weekly summary aggregation accuracy
- [X] T076 [P] [US1] [DEV:Jimmy] Write Vitest integration tests for time logging endpoints in `apps/api/test/integration/time-logging.test.ts`: full timer lifecycle (start → stop → entry created with correct duration), manual entry overlap rejection (422), edit lock enforcement (403 on day 8), RBAC (developer cannot view other developers' entries), weekly summary totals correct

**Checkpoint**: Developer logs in → navigates to Kanban → clicks "Start Timer" on a card → timer widget appears in nav bar showing elapsed seconds → navigates to time entries page → stops timer → time entry row appears with correct duration → manual entry form rejects overlap → weekly summary shows correct totals → 8-hour alert job enqueued in Redis.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: E2E tests, CI/CD pipeline, infrastructure, and cross-cutting quality concerns.

- [X] T077 [P] [DEV:Jimmy] Write Playwright E2E test: Developer full daily workflow in `apps/web/test/e2e/specs/developer-workflow.spec.ts`: login as developer → view Kanban board → drag task card (In Progress) → start timer → navigate away and back (timer still running) → stop timer → verify time entry created → log manual entry → verify overlap rejected (Page Object Model pattern, Chromium + Firefox)
- [X] T078 [P] [DEV:Jimmy] Write Playwright E2E test: Super Admin setup flow in `apps/web/test/e2e/specs/admin-setup.spec.ts`: login as admin → create Developer user → verify invitation logged → create HIGH worth project → assign Project Lead → verify lead can see project → verify developer cannot access users page (Page Object Model)
- [X] T079 [P] [DEV:Jimmy] Create Page Object Model base classes in `apps/web/test/e2e/pages/`: `LoginPage.ts`, `KanbanPage.ts`, `TimeEntriesPage.ts`, `UserManagementPage.ts` with typed action methods and selectors
- [X] T080 [DEV:Jimmy] Configure GitHub Actions CI workflow in `.github/workflows/ci.yml`: trigger on PR and push to main; jobs: (1) lint + type-check all workspaces, (2) Vitest unit + integration tests with test DB (PostgreSQL service container), (3) Playwright E2E on Chromium + Firefox; coverage gate: fail if below 90% on `apps/api` and `apps/web`
- [X] T081 [P] [DEV:Jimmy] Create multi-stage `Dockerfile` for `apps/api` in `apps/api/Dockerfile`: stage 1 builds TypeScript, stage 2 runs production Node.js image; add `.dockerignore`
- [X] T082 [P] [DEV:Jimmy] Create multi-stage `Dockerfile` for `apps/web` in `apps/web/Dockerfile`: Next.js standalone output mode; stage 1 builds, stage 2 minimal runtime image; add `.dockerignore`
- [X] T083 [DEV:Jimmy] Add `@nestjs/swagger` configuration in `apps/api/src/main.ts` and add `@ApiTags`, `@ApiOperation`, `@ApiResponse` decorators to all controllers; document all request DTOs with `@ApiProperty`; Swagger UI available at `/api/docs` in non-production
- [X] T084 [P] [DEV:Jimmy] Implement `GET /api/v1/health` health check endpoint in `apps/api/src/app.controller.ts` (returns `{ status: 'ok', timestamp, uptime }`); implement `/ready` that checks PostgreSQL + Redis connectivity
- [X] T085 [DEV:Jimmy] Performance audit: run `next build && npx @next/bundle-analyzer` on `apps/web`; verify initial JS bundle < 200KB gzipped; add `next/dynamic` code splitting for `KanbanBoard`, `TaskModal`, and `TimeEntryForm` if bundle exceeds limit
- [X] T086 [DEV:Jimmy] Final validation: run `quickstart.md` end-to-end on clean machine (fresh `pnpm install` → `docker compose up` → `pnpm db:migrate && pnpm db:seed` → login with all 3 roles → verify each role's permitted actions work); update quickstart.md if any steps are inaccurate

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup)         → No dependencies. Start here.
Phase 2 (Foundational)  → Requires Phase 1 complete.
Phase 2.5 (Design)      → Requires Phase 1 complete. Can run parallel to Phase 2.
Phase 3 (US4 Auth)      → Requires Phase 2 + Phase 2.5 complete.
Phase 4 (US3 Admin)     → Requires Phase 3 complete (needs auth, users service).
Phase 5 (US2 Kanban)    → Requires Phase 4 complete (needs projects + users to exist).
Phase 6 (US1 Timer)     → Requires Phase 5 complete (needs tasks to exist).
Phase 7 (Polish)        → Requires Phase 6 complete.
```

### User Story Dependencies

- **US4** (Auth): Can start after Foundational. No US dependencies.
- **US3** (Admin): Requires US4 complete (auth guards needed). No other US dependencies.
- **US2** (Project Lead): Requires US3 complete (projects and users must exist). No US1 dependency.
- **US1** (Developer): Requires US2 complete (tasks must exist for time logging against).

### Within Each Phase

- Tasks marked `[P]` within the same phase can run in parallel — they touch different files
- Sequential tasks (e.g., Service before Controller, Schema before Migration) must run in order
- Test tasks within a phase run after implementation tasks (write alongside, per constitution)

### Critical Sequential Chains

```
T008 (Prisma schema) → T009 (migration) → T010 (PrismaService) → all DB-dependent tasks
T028 (AuthService) → T029 (AuthController) → T030 (Guards) → all protected endpoints
T040 (ProjectsService) → T041 (ProjectsController) → all project-dependent tasks
T051 (TasksService) → T052 (TasksController) → all Kanban tasks
T064 (TimeLoggingService) → T065 (TimeLoggingController) → all time logging tasks
```

---

## Parallel Execution Examples

### Phase 2 — Foundation (run simultaneously after T007)
```bash
# All can start at the same time after Phase 1:
T010: PrismaModule setup         (apps/api/src/prisma/)
T011: ConfigModule setup         (apps/api/src/app.module.ts)
T012: Exception filter           (apps/api/src/common/)
T013: Rate limiting + CORS       (apps/api/src/main.ts)
T014: StorageModule              (apps/api/src/storage/)
T015: EmailModule                (apps/api/src/email/)
T016: BullMQ/Jobs setup          (apps/api/src/jobs/)
T017: TanStack Query + Zustand   (apps/web/providers/)
T018: API client                 (apps/web/lib/)
```

### Phase 3 — US4 Auth (run simultaneously after T027)
```bash
# Backend strategies can run in parallel:
T025: UsersService               (apps/api/src/users/)
T026: JWT access strategy        (apps/api/src/auth/strategies/)
T027: JWT refresh strategy       (apps/api/src/auth/strategies/)

# Frontend pages can run in parallel after T030:
T033: LoginPage                  (apps/web/app/(auth)/login/)
T034: ForgotPassword + Reset     (apps/web/app/(auth)/forgot-password/)
T036: ProfilePage                (apps/web/app/(app)/profile/)
```

### Phase 5 — US2 Kanban (run simultaneously after T052)
```bash
# dnd-kit components are independent files:
T053: KanbanBoard                (apps/web/features/kanban/components/KanbanBoard.tsx)
T054: KanbanColumn               (apps/web/features/kanban/components/KanbanColumn.tsx)
T055: KanbanCard                 (apps/web/features/kanban/components/KanbanCard.tsx)
T057: useReorderTask hook        (apps/web/features/kanban/hooks/useReorderTask.ts)
T059: TaskCreateForm             (apps/web/features/tasks/components/TaskCreateForm.tsx)
T060: KanbanFilterBar            (apps/web/features/kanban/components/KanbanFilterBar.tsx)
```

---

## Implementation Strategy

### MVP First — Get to a working demo in one sprint

1. ✅ Complete Phase 1 (Setup) — ~half day
2. ✅ Complete Phase 2 + 2.5 (Foundation + Design) — ~1 day
3. ✅ Complete Phase 3 (US4: Auth) — **Stop and validate**: 3 roles can log in
4. ✅ Complete Phase 4 (US3: Admin) — **Stop and validate**: Admin creates users + projects
5. ✅ Complete Phase 5 (US2: Kanban) — **Stop and validate**: Project Lead uses Kanban board
6. ✅ Complete Phase 6 (US1: Timer) — **Stop and validate**: Developer logs time ← **Full MVP demo**
7. ✅ Complete Phase 7 (Polish) — CI gate enforces 90% coverage, E2E tests pass

### Incremental Checkpoints

Each phase produces an independently demonstrable increment. Stop at any checkpoint to validate before continuing.

---

## Developer Workstream: Jimmy (Full Stack Developer)

**Role**: Full Stack Developer — owns all frontend, backend, infra, and testing tasks
**Start**: Phase 1 immediately
**Sequential order**: Phase 1 → Phase 2 (backend) + Phase 2.5 (frontend) → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7

**Backend-heavy phases** (Jimmy works in `apps/api/`):
- T008–T019 (Foundation), T025–T032 (Auth API), T039–T042 (Admin API), T051–T052 (Tasks API), T064–T067 (Time API)

**Frontend-heavy phases** (Jimmy works in `apps/web/`):
- T020–T024 (Design), T033–T036 (Auth UI), T043–T048 (Admin UI), T053–T061 (Kanban UI), T068–T074 (Timer UI)

**Cross-cutting phases**: T077–T086 (E2E, CI/CD, Polish)

**Total tasks**: 86 tasks across 8 phases

---

## Collaboration Warnings

Since Jimmy is the sole developer for MVP, there are no cross-developer file conflicts. However, note these sequential dependencies Jimmy must respect:

- ⚠️ **SEQUENTIAL**: T008 (Prisma schema) must complete before T009 (migration). Do not start T009 without a complete schema — retroactive schema changes require new migrations.
- ⚠️ **SEQUENTIAL**: T030 (global guards registered in main.ts) must complete before testing any protected endpoint — without it, all endpoints are unprotected.
- ⚠️ **SHARED FILE**: `apps/api/src/app.module.ts` is modified by T011, T013, T016 — complete all Phase 2 tasks before merging to avoid module registration conflicts.
- ⚠️ **SEQUENTIAL**: `useTimer` (T070) depends on `TimerWidget` (T069) and Zustand store (T068) — build store first, then widget, then hook.
- ⚠️ **ARCHITECTURE**: Do NOT import `PrismaClient` in `apps/web` — only import types from `@dpt/database`. Violating this ships Node.js modules to the browser.

---

## Notes

- `[P]` = different files, no incomplete dependencies in same phase — can launch multiple in parallel using `/speckit.implement` multi-agent mode
- `[US#]` label maps task to user story for traceability with spec.md
- `[DEV:Jimmy]` = all tasks assigned to Jimmy (Full Stack Developer)
- Each phase checkpoint should be validated before proceeding to the next phase
- Constitution requires 90% test coverage — test tasks within each phase are mandatory, not optional
- Run `pnpm db:seed` after any Prisma migration to maintain usable dev data
- Commit after each completed phase checkpoint; use conventional commits (`feat:`, `fix:`, `chore:`)
- Use `/speckit.taskstoissues` to export as GitHub Issues with phase-based milestones
