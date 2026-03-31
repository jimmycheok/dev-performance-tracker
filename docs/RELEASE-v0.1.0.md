# Release v0.1.0 — MVP Phase 1

**Release Date**: 2026-03-31  
**Branch**: `001-mvp-development`  
**Developer**: Jimmy (Full Stack Developer)

---

## Overview

This is the initial MVP release of the **Developer Performance Tracker (DPT)** — Appbay Studio's internal platform for managing projects, tracking developer time, and coordinating task workflows. The platform replaces ad-hoc time-tracking and task management with a single, role-aware system for all three team roles: **Super Admin**, **Project Lead**, and **Developer**.

---

## Features Delivered

### Authentication & User Management (User Story 4)

- JWT access token (15 min) + refresh token (7 day) authentication with HttpOnly cookie
- Refresh token rotation (single-use tokens, revoked on re-use)
- **8-hour inactivity session timeout** — sessions expire after 8 hours without activity
- Role-based access control (RBAC) with `@RequireRoles()` decorator
- Three roles: `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER`
- Password reset flow via email with 24-hour expiry token
- Password change endpoint (requires current password verification)
- Avatar upload via S3 presigned URL flow with persistence
- User invitation with email notification
- User deactivation (revokes all sessions)
- Rate limiting: 10 req/min default, stricter for `/auth/login` and `/auth/forgot-password`

### Project Management (User Story 3)

- Full CRUD for projects with status lifecycle: `PLANNING → ACTIVE → ON_HOLD → COMPLETED → CANCELLED`
- Project worth classification: `HIGH`, `MEDIUM`, `LOW` with prominent badge display
- Financial tracking: budget and price fields (MYR)
- Project membership: add/remove members with `LEAD` and `DEVELOPER` roles
- Supporting document uploads: drag-and-drop, MIME validation, 50 MB limit, S3-backed
- Project-scoped data access enforcement

### Kanban Task Board (User Story 2)

- Four-column board: **Backlog → In Progress → In Review → Done**
- Drag-and-drop via `@dnd-kit` with optimistic UI updates
- Cross-column moves with status history tracking (`TaskStatusHistory`)
- Same-column reordering with transactional position re-numbering
- Task creation with title, description, priority, assignee, due date, and tags
- Task filtering by assignee, priority, tags, and date range
- Task detail modal with two-column layout

### Time Logging (User Story 1)

- One-click timer with real-time elapsed display in global nav bar (JetBrains Mono font)
- Auto-stop previous timer when starting a new one
- Manual time entry with overlap detection
- 7-day edit lock on time entries
- Soft-archive for time entries (no permanent deletion)
- Weekly time summary: per-developer, per-day sparkbar aggregation
- Billable/non-billable classification
- 8-hour timer alert via BullMQ job queue and email notification

---

## Technical Architecture

| Layer | Technology | Details |
|-------|-----------|---------|
| **Monorepo** | Turborepo + pnpm | `apps/api`, `apps/web`, `packages/database`, `packages/shared`, `packages/config` |
| **Frontend** | Next.js 14 (App Router) | shadcn/ui, Tailwind CSS, TanStack Query, Zustand, @dnd-kit |
| **Backend** | NestJS 10 | Prisma ORM, Passport.js (JWT), BullMQ |
| **Database** | PostgreSQL 15 | 12 tables, full Prisma schema with migrations |
| **Cache/Queue** | Redis 7 | BullMQ timer-alert queue |
| **Storage** | S3-compatible | MinIO (dev), AWS S3 (prod) via `@aws-sdk` |
| **Email** | AWS SES | React Email templates, console fallback in dev |
| **CI/CD** | GitHub Actions | Lint, type-check, unit/integration tests, Playwright E2E |

### API Endpoints (28 routes)

| Module | Routes |
|--------|--------|
| Auth | `POST login`, `POST refresh`, `POST logout`, `POST forgot-password`, `POST reset-password` |
| Users | `GET /users`, `POST /users`, `GET/PATCH /users/:id`, `PATCH /users/:id/status`, `POST /users/:id/resend-invitation`, `GET/PATCH /users/me`, `PATCH /users/me/password`, `POST /users/me/avatar` |
| Projects | `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`, `GET/POST /projects/:id/members`, `DELETE /projects/:id/members/:userId`, `GET/POST /projects/:id/documents/*` |
| Tasks | `GET/POST /projects/:pid/tasks`, `GET/PATCH/DELETE /tasks/:id`, `PATCH /tasks/:id/move`, `PATCH /tasks/:id/reorder` |
| Time | `GET /timers/active`, `POST /timers/start`, `POST /timers/stop`, `GET/POST /time-entries`, `PATCH/DELETE /time-entries/:id`, `GET /projects/:id/time-entries`, `GET /projects/:id/time-summary` |
| Health | `GET /health`, `GET /ready` |

---

## Testing

| Type | Framework | Files | Tests |
|------|-----------|-------|-------|
| API Unit | Vitest | 3 | auth service, tasks service, time-logging service |
| API Integration | Vitest + Supertest | 4 | auth, users, projects, tasks endpoints |
| Web Unit | Vitest + Testing Library | 6 | auth store, timer store, api client, TimerWidget, LoginPage, useCurrentUser |
| E2E | Playwright | 2 | developer workflow, admin setup flow |
| Page Objects | Playwright | 4 | LoginPage, KanbanPage, TimeEntriesPage, UserManagementPage |

CI enforces a **90% coverage gate** on both `apps/api` and `apps/web`.

---

## Local Development Setup

```bash
# 1. Clone and install
git clone https://github.com/jimmycheok/dev-performance-tracker.git
cd dev-performance-tracker
pnpm install

# 2. Start infrastructure
cp .env.example .env
# Edit .env with your JWT secrets (generate with: openssl rand -hex 32)
docker compose up -d   # PostgreSQL, Redis, MinIO

# 3. Database setup
pnpm db:migrate
pnpm db:seed

# 4. Run
pnpm dev
# API:  http://localhost:3001/api/v1
# Web:  http://localhost:3000
# Docs: http://localhost:3001/api/docs (Swagger)
```

### Seed Accounts

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@appbaystudio.com | Password123! |
| Project Lead | lead@appbaystudio.com | Password123! |
| Developer 1 | dev1@appbaystudio.com | Password123! |
| Developer 2 | dev2@appbaystudio.com | Password123! |

---

## Architecture Decision Records

| ADR | Decision |
|-----|----------|
| [001](adr/001-monorepo-with-turborepo.md) | Turborepo monorepo with pnpm workspaces |
| [002](adr/002-jwt-refresh-token-rotation.md) | JWT refresh token rotation with 8h inactivity timeout |
| [003](adr/003-optimistic-kanban-with-dnd-kit.md) | Optimistic Kanban with @dnd-kit and TanStack Query |
| [004](adr/004-s3-compatible-storage-minio-dev.md) | S3-compatible storage with MinIO for development |
| [005](adr/005-api-response-envelope.md) | Consistent API response envelope |

---

## Known Limitations

- **Desktop only** — minimum supported width is 1280px; no mobile responsive layout
- **Dark mode only** — light mode is planned for Phase 5+
- **No real-time sync** — Kanban board uses optimistic updates, not WebSockets; concurrent edits use last-write-wins
- **Email in dev** — emails are console-logged in development; production requires AWS SES configuration
- **Single-tenant** — designed for Appbay Studio internal use only

---

## What's Next (Phase 2+)

- GitHub integration (commit linking, PR tracking)
- Performance reviews and developer KPIs
- CTO Dashboard with analytics
- Code of Conduct module
- Payment milestone tracking
- Light mode theme option
- Mobile responsive layout
