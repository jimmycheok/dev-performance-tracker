# Data Model: Developer Performance Tracker — MVP Phase 1

**Branch**: `001-mvp-development`
**Created**: 2026-03-31
**Source**: `packages/database/prisma/schema.prisma`

---

## Overview

This document defines the complete Prisma schema for Phase 1. It includes:
- 10 Phase 1 entities (User, RefreshToken, PasswordResetToken, Project, ProjectMember, Task, TaskStatusHistory, TimeEntry, ActiveTimer, SupportingDocument)
- 1 stub entity reserved for Phase 4 (AuditLog)
- All Phase 2–3 entities are excluded but their FK fields are reserved where needed (e.g., `githubUsername` on User)

**Design principles**:
- Soft delete only (`isArchived`, `isRevoked`, `isUsed`) — no hard deletes for business records
- All monetary values use `Decimal` — never `Float`
- All timestamps are UTC
- Immutable history tables (`TaskStatusHistory`) have no `updatedAt`
- CUID2 for all primary keys

---

## Full Prisma Schema

```prisma
// packages/database/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─────────────────────────────────────────────
// ENUMS
// ─────────────────────────────────────────────

enum UserRole {
  SUPER_ADMIN
  PROJECT_LEAD
  DEVELOPER
}

enum ProjectStatus {
  PLANNING
  ACTIVE
  ON_HOLD
  COMPLETED
  CANCELLED
}

enum ProjectWorth {
  HIGH
  MEDIUM
  LOW
}

enum TaskStatus {
  BACKLOG
  IN_PROGRESS
  IN_REVIEW
  DONE
}

enum TaskPriority {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum ProjectMemberRole {
  LEAD
  DEVELOPER
}

// ─────────────────────────────────────────────
// AUTH & USERS
// ─────────────────────────────────────────────

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String

  role     UserRole @default(DEVELOPER)
  isActive Boolean  @default(true)

  // Profile
  avatarUrl String?

  // Phase 3 stubs (reserved for GitHub integration)
  githubUsername    String?
  githubAccessToken String? // AES-256 encrypted at rest via AWS Secrets Manager

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations
  refreshTokens       RefreshToken[]
  passwordResetTokens PasswordResetToken[]
  projectMemberships  ProjectMember[]
  createdProjects     Project[]            @relation("ProjectCreator")
  ledProjects         Project[]            @relation("ProjectLead")
  createdTasks        Task[]               @relation("TaskReporter")
  assignedTasks       Task[]               @relation("TaskAssignee")
  taskStatusMoves     TaskStatusHistory[]
  timeEntries         TimeEntry[]
  activeTimer         ActiveTimer?
  uploadedDocuments   SupportingDocument[]
  auditActions        AuditLog[]

  @@map("users")
}

model RefreshToken {
  id        String @id @default(cuid())
  userId    String
  user      User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  tokenHash String   @db.VarChar(255)
  isRevoked Boolean  @default(false)
  expiresAt DateTime
  issuedAt  DateTime @default(now())
  rotatedAt DateTime?

  // Optional: for audit / theft detection
  userAgent String?
  ipAddress String?

  @@index([userId])
  @@index([expiresAt])
  @@map("refresh_tokens")
}

model PasswordResetToken {
  id     String @id @default(cuid())
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  tokenHash String   @db.VarChar(255)
  isUsed    Boolean  @default(false)
  expiresAt DateTime
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("password_reset_tokens")
}

// ─────────────────────────────────────────────
// PROJECTS
// ─────────────────────────────────────────────

model Project {
  id          String  @id @default(cuid())
  name        String
  description String?
  clientName  String?

  // Status lifecycle: PLANNING → ACTIVE → ON_HOLD → COMPLETED | CANCELLED
  status ProjectStatus @default(PLANNING)

  // Business priority badge — set by Super Admin
  worth ProjectWorth @default(MEDIUM)

  // Financial (MYR) — Decimal, never Float
  budget Decimal? @db.Decimal(15, 2)
  price  Decimal? @db.Decimal(15, 2)

  startDate     DateTime?
  endDate       DateTime?
  actualEndDate DateTime?

  isArchived Boolean  @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  // Relations
  createdById   String
  createdBy     User    @relation("ProjectCreator", fields: [createdById], references: [id])
  projectLeadId String?
  projectLead   User?   @relation("ProjectLead", fields: [projectLeadId], references: [id])

  members    ProjectMember[]
  tasks      Task[]
  timeEntries TimeEntry[]
  documents  SupportingDocument[]
  auditLogs  AuditLog[]

  @@index([status])
  @@index([isArchived])
  @@map("projects")
}

model ProjectMember {
  projectId String
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  userId    String
  user      User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  role     ProjectMemberRole @default(DEVELOPER)
  joinedAt DateTime          @default(now())
  removedAt DateTime?        // null = still active member
  addedById String

  @@id([projectId, userId])
  @@index([userId])
  @@map("project_members")
}

// ─────────────────────────────────────────────
// TASKS
// ─────────────────────────────────────────────

model Task {
  id        String @id @default(cuid())
  projectId String
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  title       String
  description String?

  status   TaskStatus   @default(BACKLOG)
  priority TaskPriority @default(MEDIUM)

  // Ordering within column (0-indexed integer, bulk-updated on move)
  position Int @default(0)

  // Assignments
  reporterId String
  reporter   User    @relation("TaskReporter", fields: [reporterId], references: [id])
  assigneeId String?
  assignee   User?   @relation("TaskAssignee", fields: [assigneeId], references: [id])

  estimatedHours Decimal? @db.Decimal(6, 2)
  dueDate        DateTime?
  tags           String[]  // PostgreSQL array

  isArchived Boolean  @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  // Relations
  statusHistory TaskStatusHistory[]
  timeEntries   TimeEntry[]

  @@index([projectId, status])
  @@index([projectId, assigneeId])
  @@index([isArchived])
  @@map("tasks")
}

// Immutable — no updatedAt
model TaskStatusHistory {
  id     String @id @default(cuid())
  taskId String
  task   Task   @relation(fields: [taskId], references: [id], onDelete: Cascade)

  fromStatus TaskStatus
  toStatus   TaskStatus
  fromPosition Int?
  toPosition   Int?

  movedById String
  movedBy   User   @relation(fields: [movedById], references: [id])
  movedAt   DateTime @default(now())

  @@index([taskId])
  @@index([movedAt])
  @@map("task_status_history")
}

// ─────────────────────────────────────────────
// TIME LOGGING
// ─────────────────────────────────────────────

model TimeEntry {
  id        String @id @default(cuid())
  taskId    String
  task      Task   @relation(fields: [taskId], references: [id])
  projectId String  // denormalized for query efficiency
  project   Project @relation(fields: [projectId], references: [id])
  userId    String
  user      User   @relation(fields: [userId], references: [id])

  description     String?
  startTime       DateTime
  endTime         DateTime?
  durationMinutes Int?     // computed on stop: (endTime - startTime) in minutes

  isManual  Boolean  @default(false)
  isBillable Boolean @default(true)

  // Edit lock: entries older than 7 days cannot be modified
  // Enforced at service layer, not DB constraint
  date DateTime // The calendar date of the entry (for weekly summary grouping)

  isArchived Boolean  @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([userId, date])
  @@index([projectId, userId])
  @@index([taskId])
  @@map("time_entries")
}

// One active timer per user at any time
model ActiveTimer {
  userId    String  @id
  user      User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  taskId    String
  projectId String
  startedAt DateTime @default(now())

  @@map("active_timers")
}

// ─────────────────────────────────────────────
// FILES & DOCUMENTS
// ─────────────────────────────────────────────

model SupportingDocument {
  id        String  @id @default(cuid())
  projectId String
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  name     String // Display filename
  fileUrl  String // S3 object URL
  fileSize Int    // Bytes
  mimeType String

  uploadedById String
  uploadedBy   User   @relation(fields: [uploadedById], references: [id])
  uploadedAt   DateTime @default(now())

  @@index([projectId])
  @@map("supporting_documents")
}

// ─────────────────────────────────────────────
// AUDIT LOG — Phase 4 stub (schema reserved now)
// ─────────────────────────────────────────────

// Immutable — no updatedAt; no soft delete
model AuditLog {
  id        String @id @default(cuid())
  actorId   String
  actor     User   @relation(fields: [actorId], references: [id])

  action     String // e.g., "PROJECT_CREATED", "TASK_MOVED", "USER_DEACTIVATED"
  entityType String // e.g., "Project", "Task", "User"
  entityId   String

  previousState Json? // jsonb
  nextState     Json? // jsonb

  projectId String?
  project   Project? @relation(fields: [projectId], references: [id])

  ipAddress String?
  userAgent String?
  createdAt DateTime @default(now())

  @@index([actorId])
  @@index([entityType, entityId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

---

## Entity Relationship Summary

```
User
 ├── RefreshToken (1:many)
 ├── PasswordResetToken (1:many)
 ├── ProjectMember (1:many) → Project
 ├── Project [createdBy] (1:many)
 ├── Project [projectLead] (1:many)
 ├── Task [reporter] (1:many)
 ├── Task [assignee] (1:many)
 ├── TaskStatusHistory [movedBy] (1:many)
 ├── TimeEntry (1:many)
 ├── ActiveTimer (1:1)
 ├── SupportingDocument (1:many)
 └── AuditLog (1:many)

Project
 ├── ProjectMember (1:many) → User
 ├── Task (1:many)
 ├── TimeEntry (1:many, denormalized)
 ├── SupportingDocument (1:many)
 └── AuditLog (1:many)

Task
 ├── TaskStatusHistory (1:many)
 └── TimeEntry (1:many)
```

---

## Key Constraints & Business Rules

| Rule | Enforcement |
|------|-------------|
| One active timer per user | `ActiveTimer.userId @id` (unique by PK) — starting new timer deletes existing row |
| No overlapping time entries per user | Service layer: query for overlapping `[startTime, endTime]` range before insert |
| Time entry edit lock after 7 days | Service layer: check `entry.date < now() - 7 days` before allowing PATCH |
| Time entry soft archive only | `isArchived` flag; no DELETE endpoint exposed |
| Project soft archive only | `isArchived` flag; status cannot regress (e.g., COMPLETED → ACTIVE) |
| Monetary values as Decimal | `budget`, `price` fields use `@db.Decimal(15, 2)` — 13 digits + 2 decimal places (supports up to MYR 9,999,999,999,999.99) |
| `TaskStatusHistory` is immutable | No `updatedAt`; no UPDATE or DELETE endpoints |
| `AuditLog` is immutable | No `updatedAt`; Phase 4 implementation only writes, never updates/deletes |
| `ProjectMember.removedAt` soft removal | Setting `removedAt` = now() removes access; row is retained for history |

---

## Indexes

All foreign keys have corresponding indexes. Additional indexes:

| Table | Index | Reason |
|-------|-------|--------|
| `users` | `email` (unique) | Login lookup |
| `projects` | `status`, `isArchived` | Dashboard list filters |
| `tasks` | `(projectId, status)` | Kanban board load |
| `tasks` | `(projectId, assigneeId)` | Board filter by assignee |
| `time_entries` | `(userId, date)` | Weekly summary query |
| `time_entries` | `(projectId, userId)` | Project time log view |
| `task_status_history` | `taskId`, `movedAt` | Task history modal |
| `refresh_tokens` | `userId`, `expiresAt` | Refresh + cleanup queries |
| `audit_logs` | `(entityType, entityId)`, `createdAt` | Phase 4 audit viewer |

---

## Phase 2–5 Reserved Fields

These fields exist in Phase 1 schema to avoid future migrations breaking existing data:

| Field | Entity | Phase |
|-------|--------|-------|
| `githubUsername` | User | Phase 3 |
| `githubAccessToken` | User | Phase 3 |
| `previousState`, `nextState` | AuditLog | Phase 4 |
| `AuditLog` table | — | Phase 4 (full implementation) |
