# Developer Performance Tracker — Requirements

**Project**: Developer Performance Tracker (DPT)
**Client**: Appbay Studio SDN BHD (internal)
**Repo**: https://github.com/jimmycheok/dev-performance-tracker
**Version**: 1.1.0
**Date**: 2026-03-30
**Last Amended**: 2026-03-30 — Added Module 13 (Project Documentation)
**Status**: Firmed — Ready for SDD

---

## Overview

The Developer Performance Tracker is an internal tool for Appbay Studio's software development department. It consolidates project management, developer time tracking, Kanban task workflows, GitHub activity ingestion, developer performance rating, invoice milestone notifications, and escalation management into a single department-facing platform.

**Primary stakeholders:**
- **CTO/HOD** — consolidated view of developer output, project health, and team performance
- **Project Leads** — structured tools to manage developers, escalate issues, and handle project operations
- **Developers** — fast, low-friction time logging and task tracking

---

## Confirmed Decisions

| Decision | Answer |
|----------|--------|
| COC meaning | **Certificate of Completion** — sign-off document when a phase/project is delivered; triggers payment eligibility |
| Ops & Finance notification | **Email only** — no system login needed; milestone trigger sends email to distribution list |
| GitHub repo structure | **Mix of org + personal repos** — per-developer OAuth; developers individually connect their GitHub accounts |
| Developer review visibility | **Developers cannot see ratings or comments** — HOD handles all performance conversations directly. Project Lead can flag a developer as "underperforming" to immediately alert HOD |
| Multi-tenancy | **Single company** — Appbay Studio internal only; no org scoping needed |
| Kanban columns | **Fixed** — Backlog → In Progress → In Review → Done |

---

## Roles

| Role | Description |
|------|-------------|
| **Super Admin (CTO / HOD)** | Creates projects, defines milestones, manages all users and roles, views full CTO dashboard, receives escalation and underperform alerts, resolves escalations, views all performance data |
| **Project Lead** | Manages assigned projects: creates COC, triggers invoice milestones, adds/removes developers, submits monthly performance reviews, flags underperforming developers, escalates issues to HOD |
| **Developer** | Views assigned projects, logs time via timer or manual entry, moves Kanban tasks, connects GitHub account, views own assigned tasks |

---

## Role-Based Capability Matrix

| Capability | Super Admin | Project Lead | Developer |
|-----------|-------------|-------------|-----------|
| Create users / assign roles | ✅ | — | — |
| Create projects (with budget, price, worth) | ✅ | — | — |
| Assign Project Lead to project | ✅ | — | — |
| Add/remove developers to project | ✅ | ✅ (own project) | — |
| Attach supporting documents | ✅ | — | — |
| View all projects | ✅ | ✅ (assigned only) | ✅ (assigned only) |
| Create/edit tasks | ✅ | ✅ | ✅ (assigned project) |
| Move Kanban cards | ✅ | ✅ | ✅ (own tasks) |
| Start/stop timer | — | — | ✅ |
| Log time manually | ✅ | ✅ | ✅ |
| View all time entries on a project | ✅ | ✅ (own project) | ✅ (own only) |
| Create/submit performance review | — | ✅ (own project devs) | — |
| Flag developer as underperforming | — | ✅ | — |
| View performance reviews | ✅ (all) | ✅ (own submitted) | ❌ (none) |
| Create COC | — | ✅ | — |
| Define payment milestones | ✅ | — | — |
| Trigger invoice milestone | — | ✅ (own project) | — |
| Submit escalation to HOD | — | ✅ | — |
| View/resolve escalations | ✅ (all) | ✅ (own submitted) | — |
| Connect GitHub account | — | — | ✅ |
| Associate GitHub repo with project | ✅ | ✅ (own project) | — |
| View CTO performance dashboard | ✅ | — | — |
| View audit log | ✅ | — | — |
| Create/edit project documentation | ✅ | ✅ | ✅ (assigned project) |
| Create doc folders | ✅ | ✅ | ✅ (assigned project) |
| Delete documentation | ✅ | ✅ (own docs) | ✅ (own docs) |
| Upload images/files in docs | ✅ | ✅ | ✅ (assigned project) |
| View project documentation | ✅ | ✅ (assigned) | ✅ (assigned) |

---

## Data Model

### User
```
id, name, email, passwordHash
role: SUPER_ADMIN | PROJECT_LEAD | DEVELOPER
avatarUrl?, githubUsername?, githubAccessToken (AES-256 encrypted)?
isActive, createdAt, updatedAt
```

### Project
```
id, name, description
status: PLANNING | ACTIVE | ON_HOLD | COMPLETED | CANCELLED
worth: HIGH | MEDIUM | LOW        ← company priority badge
budget (Decimal MYR), price (Decimal MYR)
startDate, endDate, actualEndDate?
clientName?, createdById, projectLeadId?
isArchived, createdAt, updatedAt
```

### ProjectMember
```
projectId, userId
role: LEAD | DEVELOPER
joinedAt, removedAt?, addedById
```

### Task
```
id, projectId, title, description?
status: BACKLOG | IN_PROGRESS | IN_REVIEW | DONE
priority: LOW | MEDIUM | HIGH | CRITICAL
assigneeId?, reporterId
estimatedHours?, dueDate?, position (int), tags[]
createdAt, updatedAt
```

### TaskStatusHistory  *(immutable)*
```
taskId, fromStatus, toStatus, movedById, movedAt
```

### TimeEntry
```
id, taskId, projectId (denormalized), userId
description?, startTime, endTime?, durationMinutes (computed)
isManual, billable (boolean), date
createdAt
```

### ActiveTimer  *(one per user)*
```
userId (unique), taskId, projectId, startedAt
```

### PerformanceReview
```
id, projectId, reviewerId (Lead), revieweeId (Developer)
period: YYYY-MM
rating (1–5), communication (1–5), codeQuality (1–5)
deliveryReliability (1–5), initiative (1–5)
comment (text, min 50 chars)
isUnderperforming (boolean)   ← triggers immediate HOD alert
isSubmitted, submittedAt, createdAt
UNIQUE(projectId, revieweeId, period)
```
> Developers CANNOT see their own reviews. HOD-only visibility.

### COCEntry  (Certificate of Completion)
```
id, projectId, title, description, phaseOrMilestoneRef?
effectiveDate, createdById
attachmentUrls[] (S3)
status: DRAFT | SUBMITTED | ACKNOWLEDGED
createdAt, updatedAt
```

### PaymentMilestone
```
id, projectId, title, description?, amount (Decimal MYR), dueDate?
status: PENDING | TRIGGERED | INVOICED | PAID
triggeredAt?, triggeredById?, notificationSentAt?
createdAt
```

### SupportingDocument
```
id, projectId, name, fileUrl (S3), fileSize, mimeType
uploadedById, uploadedAt
```

### Issue  (Escalation)
```
id, projectId?, submittedById
category: PROJECT | CLIENT | PARTNER | DEVELOPER
severity: LOW | MEDIUM | HIGH | CRITICAL
title, description, relatedUserId?
status: OPEN | ACKNOWLEDGED | RESOLVED | CLOSED
resolution?, resolvedById?, resolvedAt?
createdAt, updatedAt
```

### GithubCommit
```
id, userId, projectId?, sha (unique), message, authoredAt
additions, deletions, changedFiles
repositoryName, repositoryOwner, branch, pullRequestNumber?
createdAt
```

### GithubRepository
```
id, projectId, repositoryFullName
addedById, addedAt, lastSyncedAt?, isActive
```

### Notification
```
id, userId, type (enum), title, body
relatedEntityType?, relatedEntityId?
isRead, readAt?, createdAt
```

### AuditLog  *(immutable — no updatedAt)*
```
id, actorId, action, entityType, entityId
previousState (jsonb), nextState (jsonb)
ipAddress?, userAgent?, createdAt
```

### ProjectDocFolder
```
id, projectId, name, description?
position (int)              ← ordering within project
createdById, createdAt, updatedAt
isArchived
```

### ProjectDoc
```
id, projectId, folderId?    ← optional folder; null = root level
title
content (text)              ← raw Markdown stored as text
excerpt (string)            ← auto-generated first 200 chars for list preview
authorId, lastEditedById?
createdAt, updatedAt
isArchived
```

### DocAttachment
```
id, docId, projectId (denormalized)
name                        ← display filename
fileUrl (S3)
fileSize, mimeType
uploadedById, uploadedAt
```

---

## Feature Modules

### Module 1 — Auth & User Management
- JWT: 15-min access token + 7-day refresh token (HTTP-only cookie, rotation)
- Login, logout, password reset (email via SES)
- User CRUD + role assignment by Super Admin only
- Profile: name, avatar (S3 upload), GitHub OAuth connection
- RBAC guard on every API route

### Module 2 — Project Management
- Super Admin creates projects: name, description, price, budget, start/end dates, worth, client name
- **Project Worth badge** (HIGH / MEDIUM / LOW) displayed prominently on all project views
- Assign/change Project Lead (Super Admin)
- Add/remove developers (Super Admin or Project Lead)
- Supporting documents: presigned S3 PUT — PDF, DOCX, XLSX, PNG, JPG, max 50MB
- Status lifecycle: PLANNING → ACTIVE → ON_HOLD → COMPLETED / CANCELLED
- Soft archive only (no hard delete)
- Overview page: timeline, budget burn, member list, milestone summary

### Module 3 — Kanban Task Board
- Fixed columns: **Backlog → In Progress → In Review → Done**
- Drag-and-drop: `@dnd-kit/core` + `@dnd-kit/sortable`
- `position` integer per column; bulk-update on reorder
- Optimistic UI on drag → sync to API in background
- Every column move recorded in `TaskStatusHistory`
- Task modal: all fields + time logged + linked GitHub commits
- Inline task creation per column
- Filters: assignee, priority, tag, date range
- Project Lead: toggle between assigned projects

### Module 4 — Time Logging
- Quick-start timer: one click → starts against current task; elapsed time in global top nav
- One active timer per user — starting new auto-stops previous; BullMQ alert if > 8 hours
- Manual entry: date, duration, task, description (retroactive)
- **Billable / Non-billable** classification per entry
- No overlapping entries per user (backend enforced)
- Weekly summary: per developer, per project

### Module 5 — Developer Performance
- Monthly review: Project Lead → each developer on their project
- Dimensions: overall, communication, code quality, delivery reliability, initiative (all 1–5)
- Mandatory comment (min 50 chars); draft save; immutable after submission
- **"Flag as Underperforming"** → immediate in-app + email alert to HOD
- Developers see nothing from their reviews
- BullMQ: remind Project Leads on 25th each month for missing reviews
- HOD view: all underperform flags + filter by project / developer / period

### Module 6 — Certificate of Completion (COC)
- Project Lead creates COC per project phase/delivery
- Status: DRAFT → SUBMITTED → ACKNOWLEDGED (Super Admin)
- Attachment support (S3); full history log per project
- Every state change audit-logged

### Module 7 — Payment Milestones & Invoice Notification
- Super Admin defines milestones: title, amount (MYR), due date
- Project Lead triggers milestone when condition is met
- BullMQ job on trigger → email to Ops + Finance distribution lists via SES
  - Content: project name, milestone title, amount, project lead, timestamp
- Status: PENDING → TRIGGERED → INVOICED → PAID
- INVOICED / PAID updatable by Super Admin; all transitions audit-logged

### Module 8 — Issue Escalation
- Project Lead submits to HOD: category, severity, description, optional project + developer refs
- HOD receives in-app + email notification immediately
- HOD responds with resolution notes, closes issue
- Status: OPEN → ACKNOWLEDGED → RESOLVED → CLOSED
- Project Lead sees own; Super Admin sees all

### Module 9 — GitHub Integration
- Per-developer OAuth: `repo` + `read:user` scopes (mix of org + personal repos)
- Tokens encrypted AES-256 at rest; key in AWS Secrets Manager
- Consent UI shows exact permissions before GitHub redirect
- Project Lead/Super Admin links GitHub repo to project
- BullMQ hourly sync: pull commits for all linked repos
- Task linking: `[DPT-123]` in commit message or manual UI selection
- Developer activity panel: commits by week, file change velocity, PR contributions
- Visibility: Super Admin (all), Project Lead (own project), Developer (own commits)
- **Disclaimer on all GitHub metrics**: "Commit volume is an activity indicator, not a measure of value"
- GitHub linking is optional

### Module 10 — CTO Performance Dashboard
- Developer performance over time (line chart, filter by project/developer)
- Time logged vs estimated per project (bar chart — burn rate)
- Performance rating breakdown per developer (radar chart)
- Commit frequency heatmap (GitHub-style calendar)
- Project health matrix: all projects × worth / status / budget burn / milestone status
- **Underperform flag tracker**: flagged developers, date flagged, project, project lead
- Monthly review completion rate (which leads are behind)
- Filters: date range, project (multi), developer (multi), worth
- PDF export (server-side Puppeteer); CSV export of raw data

### Module 11 — Audit Log Viewer
- Super Admin only; paginated (max 100/page)
- Filters: entity type, action, actor, date range
- Immutable — no editing or deletion

### Module 12 — Notification Centre
- In-app bell with unread badge; SSE for real-time delivery
- Email via SES for: milestone trigger, escalation, underperform flag, review reminder
- Users can opt out of non-critical email types

### Module 13 — Project Documentation

A project-scoped wiki for all members assigned to a project. Simpler than Notion — no nested databases or programmatic blocks — just a clean Markdown editor with file support.

**Access**: All roles (Super Admin, Project Lead, Developer) can read and write docs on their assigned projects. Not gated by role — it is a shared knowledge space.

#### Document Structure
- Docs live inside a project alongside the Kanban board (separate tab/section in project view)
- **Folders**: flat one-level folder organisation per project (e.g., "Architecture", "Meeting Notes", "API Docs", "Client Briefs")
  - Folders can be created, renamed, reordered, and archived
  - No nested sub-folders — keeps navigation simple and scannable
- **Root-level docs**: docs without a folder are listed at the top of the sidebar under "Uncategorised"
- A project starts with no folders and no docs — users build the structure as needed

#### Editor
- **Markdown editor with toolbar** — WYSIWYG-style toolbar buttons that insert Markdown syntax, while the content is stored and displayed as rendered Markdown
- Recommended library: **Tiptap** (ProseMirror-based, outputs Markdown; extensible with image, file, code block, and table nodes)
- Toolbar capabilities:
  - Headings (H1, H2, H3)
  - Bold, italic, strikethrough, inline code
  - Ordered and unordered lists
  - Blockquote
  - Code block with syntax highlight
  - Horizontal rule
  - Hyperlink (insert/edit URL)
  - Image inline embed (see Media Uploads below)
  - Table (basic — insert row/column, delete row/column)
- Split-pane or toggle between **Edit** and **Preview** modes
- Content stored as **raw Markdown text** in the database (`content` column, PostgreSQL `text`)
- Auto-save draft while editing (debounced, every 2 seconds) — saves to local state; explicit **Save** button publishes the update

#### Media Uploads
- **Inline images**: drag-and-drop or toolbar button → presigned S3 PUT → image URL inserted into Markdown as `![alt](url)`
- **File attachments**: attached at the bottom of the doc (not inline) — PDF, DOCX, XLSX, ZIP, and other common formats; max 50MB per file
- Supported image formats for inline embed: PNG, JPG, GIF, WebP, SVG
- All uploads are stored in S3 under `projects/{projectId}/docs/{docId}/`
- Stored in `DocAttachment` table; inline image URLs reference S3 directly

#### Doc List / Sidebar
- Left sidebar within the Documentation tab shows: folder list + ungrouped docs
- Each folder is collapsible; shows doc count badge
- Each doc entry shows: title + excerpt (first 200 chars of content) + last edited by + last edited at
- Search: free-text search across doc titles and content within the project (PostgreSQL full-text search using `tsvector` on `title || content`)

#### Archiving
- Docs and folders can be archived (soft delete — `isArchived = true`)
- Archived docs are hidden from the main view but accessible via an "Archived" toggle
- Archived docs are never hard-deleted — they remain queryable for audit purposes
- No restore UI needed at MVP — archiving is one-way for simplicity; recovery via Super Admin if needed

#### Permissions Detail
| Action | Super Admin | Project Lead | Developer |
|--------|-------------|--------------|-----------|
| Create doc | ✅ | ✅ | ✅ (assigned project) |
| Edit any doc | ✅ | ✅ | ✅ (own docs only) |
| Edit others' doc | ✅ | ✅ | ❌ |
| Delete/archive own doc | ✅ | ✅ | ✅ |
| Delete/archive others' doc | ✅ | ✅ | ❌ |
| Create/rename/archive folder | ✅ | ✅ | ✅ |
| Upload files/images | ✅ | ✅ | ✅ (assigned project) |
| View all docs in project | ✅ | ✅ (assigned) | ✅ (assigned) |

> Developers can edit only their own authored docs. Project Leads can edit any doc within their project. Super Admin can edit any doc across all projects.

#### What is NOT in scope (intentionally simple)
- No real-time collaborative editing (no OT/CRDT) — last-save wins; show "last edited by" to reduce conflicts
- No doc versioning or change history at MVP — may be added in Phase 5+
- No comments or inline annotations on docs
- No doc-to-doc links or cross-referencing (beyond manual hyperlinks)
- No public sharing or export at MVP
- No nested folder hierarchy — flat folders only

---

## Suggested Phase 5+ Features

These should be considered in the data model design from day one:

| Feature | Value |
|---------|-------|
| Sprint Velocity Tracking | Story points committed vs delivered; `Sprint` entity + `sprintId` on Task |
| PR Review Participation Score | PRs reviewed + review comments per developer — collaboration signal |
| Estimated vs Actual Alerts | Flag when actual time > 150% of estimate, notify Project Lead |
| Developer Capacity Planner | Weekly planned vs logged vs available hours view |
| Mood / Wellbeing Check-in | Weekly Friday emoji/1–5 prompt; anonymous aggregate to HOD |
| Automated Monthly Summary PDF | Generated + emailed 1st of month to HOD + Project Leads |
| Developer Goal Setting (OKRs) | 1–3 goals per developer per quarter, checked in monthly during review |
| Task Comment Thread | Per-task discussion with @mentions |
| Time Anomaly Detection | Nightly flag: devs with 0 time logged in 3+ business days on active project |
| Billable Hours Profitability | Billable hours cost vs project contract price — profitability signal |

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Repo | Turborepo monorepo |
| Frontend | Next.js 14 (App Router) + TypeScript |
| UI | shadcn/ui minimal + Tailwind CSS (Tier 3 internal tool, dark mode default) |
| Drag-and-drop | @dnd-kit/core + @dnd-kit/sortable |
| State | TanStack Query + Zustand |
| Forms | React Hook Form + Zod |
| Rich Text Editor | Tiptap (ProseMirror-based, Markdown output, image/file/table nodes) |
| Charts | Recharts |
| Backend | NestJS + TypeScript |
| ORM / DB | Prisma + PostgreSQL |
| Jobs | BullMQ + Redis |
| Real-time | SSE (NestJS SSE module) |
| Auth | Passport.js (JWT + GitHub OAuth) |
| File Storage | AWS S3 (presigned URLs) |
| Email | AWS SES + React Email |
| Infrastructure | AWS ECS Fargate + RDS + ElastiCache (ap-southeast-1) |
| IaC | Terraform |
| CI/CD | GitHub Actions (90% coverage gate) |
| Testing | Vitest + Playwright |

**Design exception**: CTO Dashboard module gets Tier 1 polish (subtle gradients, richer chart themes, trend indicators).

---

## Background Jobs

| Job | Schedule / Trigger |
|-----|--------------------|
| `github-sync` | Every hour |
| `review-reminder` | 25th of month, 9AM |
| `monthly-report` | 1st of month, 7AM |
| `timer-reminder` | Every 30 minutes |
| `anomaly-detection` | Nightly midnight |
| `milestone-notification` | On milestone trigger |
| `escalation-notification` | On escalation create |
| `underperform-notification` | On underperform flag |

---

## Delivery Phases

| Phase | Scope |
|-------|-------|
| **1** | Auth, user management, project CRUD, Kanban board, time logging + timer |
| **2** | Performance reviews + underperform flag, COC, payment milestones + email, issue escalation, project documentation |
| **3** | GitHub OAuth, commit sync, developer activity panel, task linking |
| **4** | CTO dashboard, charts, PDF/CSV export, audit log viewer |
| **5+** | Sprint velocity, PR participation, capacity planner, wellbeing check-in, monthly report, goal setting |

---

## Next Steps

Start SDD workflow for Phase 1:

```
/speckit.specify   — Phase 1 feature spec
/speckit.design    — Design system (Tier 3, dark, Zinc/Blue, Inter + JetBrains Mono)
/speckit.plan      — Monorepo architecture, NestJS modules, Prisma schema
/speckit.tasks     — Tasks with [DEV:role] markers for team assignment
/speckit.taskstoissues — Export to GitHub Issues with phase milestones
```

---

*This document is the living requirements reference. Amend it as requirements evolve.*
