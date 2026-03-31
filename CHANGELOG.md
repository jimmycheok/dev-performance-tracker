# Changelog

All notable changes to the Developer Performance Tracker (DPT) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-03-31

### Added

- **Authentication & RBAC**: JWT access/refresh token flow with role-based guards (Super Admin, Project Lead, Developer). Password reset via email with 24-hour expiry. 8-hour inactivity session timeout (FR-006).
- **User Management**: Super Admin can create, deactivate, and manage user accounts. Invitation emails sent on user creation. Avatar upload via S3 presigned URL flow.
- **Project Management**: Full CRUD for projects with status transitions (Planning → Active → Completed/Cancelled), worth classification (High/Medium/Low), budget tracking, and supporting document uploads (50 MB max, S3-backed).
- **Project Membership**: Add/remove project members with Lead and Developer roles. Project-scoped data access.
- **Kanban Task Board**: Four-column board (Backlog → In Progress → In Review → Done) with drag-and-drop via @dnd-kit. Optimistic UI updates with TanStack Query cache rollback on error. Task creation, editing, priority/assignee/tags, and status history tracking.
- **Time Logging**: One-click timer with real-time display in the global nav bar. Manual time entry with overlap detection. 7-day edit lock. Soft-archive for time entries. Weekly time summary aggregated by developer and day.
- **Timer Alerts**: 8-hour timer alert via BullMQ job queue and email notification.
- **Frontend**: Next.js 14 App Router with shadcn/ui component library, dark zinc theme, Zustand state management, and TanStack Query data fetching.
- **Backend**: NestJS 10 API with Prisma ORM, PostgreSQL, Redis (BullMQ), S3-compatible storage (MinIO for dev, AWS S3 for prod), and Swagger API documentation.
- **Infrastructure**: Turborepo monorepo with pnpm workspaces. Docker Compose for local development (PostgreSQL, Redis, MinIO). Multi-stage Dockerfiles for API and web apps. GitHub Actions CI with lint, type-check, unit/integration tests, and E2E tests.
- **Testing**: Vitest unit and integration tests for API services and controllers. Vitest component tests for frontend stores, hooks, and components. Playwright E2E tests for developer workflow and admin setup flow. 90% coverage gate.
