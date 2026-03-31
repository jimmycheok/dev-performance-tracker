# API Contract: Tasks

**Base path**: `/api/v1`
**Auth**: All endpoints require `Authorization: Bearer <access_token>`.

---

## GET /api/v1/projects/:projectId/tasks

Get all tasks for a project (used to load the Kanban board). Returns tasks grouped by status for efficient board rendering.

**Roles**: All authenticated (scoped to project access).

**Query params**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `assigneeId` | string | — | Filter by assignee user ID |
| `priority` | enum | — | Filter by LOW, MEDIUM, HIGH, CRITICAL |
| `tags` | string[] | — | Filter by tag (comma-separated) |
| `dueBefore` | ISO date | — | Tasks due before this date |
| `isArchived` | boolean | false | Include archived tasks |

**Response 200**
```json
{
  "success": true,
  "data": {
    "BACKLOG": [
      {
        "id": "clx...",
        "title": "Set up authentication module",
        "description": "Implement JWT auth with NestJS Passport.",
        "status": "BACKLOG",
        "priority": "HIGH",
        "position": 0,
        "tags": ["backend", "auth"],
        "estimatedHours": "8.00",
        "dueDate": "2026-04-15T00:00:00.000Z",
        "assignee": { "id": "clx...", "name": "Ahmad Farhan", "avatarUrl": null },
        "reporter": { "id": "clx...", "name": "Jimmy Cheok", "avatarUrl": null },
        "totalTimeLoggedMinutes": 0,
        "isArchived": false,
        "createdAt": "2026-03-31T00:00:00.000Z",
        "updatedAt": "2026-03-31T00:00:00.000Z"
      }
    ],
    "IN_PROGRESS": [],
    "IN_REVIEW": [],
    "DONE": []
  }
}
```

---

## POST /api/v1/projects/:projectId/tasks

Create a new task in a project.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER` (own assigned project).

**Request**
```json
{
  "title": "Set up authentication module",
  "description": "Implement JWT auth with NestJS Passport.",
  "status": "BACKLOG",
  "priority": "HIGH",
  "assigneeId": "clx...",
  "estimatedHours": 8,
  "dueDate": "2026-04-15",
  "tags": ["backend", "auth"]
}
```

**Required fields**: `title`
**Defaults**: `status = BACKLOG`, `priority = MEDIUM`, `position = last in column`

**Response 201**: Full task object.

---

## GET /api/v1/tasks/:id

Get a single task with full detail including time logged and status history.

**Roles**: All authenticated (scoped to project access).

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "title": "Set up authentication module",
    "description": "...",
    "status": "IN_PROGRESS",
    "priority": "HIGH",
    "position": 0,
    "tags": ["backend", "auth"],
    "estimatedHours": "8.00",
    "dueDate": "2026-04-15T00:00:00.000Z",
    "assignee": { "id": "clx...", "name": "Ahmad Farhan", "avatarUrl": null },
    "reporter": { "id": "clx...", "name": "Jimmy Cheok", "avatarUrl": null },
    "project": { "id": "clx...", "name": "Client Portal Redesign" },
    "totalTimeLoggedMinutes": 245,
    "statusHistory": [
      {
        "fromStatus": "BACKLOG",
        "toStatus": "IN_PROGRESS",
        "movedBy": { "id": "clx...", "name": "Ahmad Farhan" },
        "movedAt": "2026-04-01T09:15:00.000Z"
      }
    ],
    "isArchived": false,
    "createdAt": "2026-03-31T00:00:00.000Z",
    "updatedAt": "2026-04-01T09:15:00.000Z"
  }
}
```

---

## PATCH /api/v1/tasks/:id

Update task metadata (title, description, priority, assignee, dueDate, tags, estimatedHours). Does NOT change status or position — use `/move` and `/reorder` for those.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER` (own assigned project).

**Request** (all fields optional)
```json
{
  "title": "Updated title",
  "priority": "CRITICAL",
  "assigneeId": "clx...",
  "dueDate": "2026-04-20",
  "tags": ["backend", "auth", "security"]
}
```

**Response 200**: Updated task object.

---

## DELETE /api/v1/tasks/:id

Soft-archive a task. Sets `isArchived = true`. Active timers against this task are stopped.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD`.

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Task archived." }
}
```

---

## PATCH /api/v1/tasks/:id/move

Move a task to a different Kanban column (cross-column status change). Creates a `TaskStatusHistory` record. Last-write-wins on concurrent moves.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER` (own assigned project for own tasks).

**Request**
```json
{
  "toStatus": "IN_PROGRESS",
  "toPosition": 0
}
```

**Valid status transitions** (all moves allowed in any direction per requirements):
- `BACKLOG ↔ IN_PROGRESS ↔ IN_REVIEW ↔ DONE`

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "status": "IN_PROGRESS",
    "position": 0,
    "updatedAt": "2026-04-01T09:15:00.000Z",
    "historyRecord": {
      "fromStatus": "BACKLOG",
      "toStatus": "IN_PROGRESS",
      "movedAt": "2026-04-01T09:15:00.000Z"
    }
  }
}
```

**Side effects**: All tasks in `toStatus` column with `position >= toPosition` have their position incremented by 1 (within a Prisma `$transaction`).

---

## PATCH /api/v1/tasks/:id/reorder

Change position within the same Kanban column (position-only reorder). No status change, no `TaskStatusHistory` record created.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER` (own assigned project).

**Request**
```json
{
  "toPosition": 2
}
```

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "position": 2,
    "updatedAt": "2026-04-01T09:16:00.000Z"
  }
}
```

**Side effects**: All tasks in the same column between old and new position are re-numbered in a Prisma `$transaction` to maintain a contiguous 0-indexed position sequence.
