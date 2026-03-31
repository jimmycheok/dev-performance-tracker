# API Contract: Time Logging

**Base path**: `/api/v1`
**Auth**: All endpoints require `Authorization: Bearer <access_token>`.

---

## GET /api/v1/timers/active

Get the caller's current active timer (if any).

**Roles**: `DEVELOPER` (own timer only). Super Admin and Project Lead may also have timers.

**Response 200 — timer running**
```json
{
  "success": true,
  "data": {
    "userId": "clx...",
    "taskId": "clx...",
    "projectId": "clx...",
    "startedAt": "2026-04-01T09:00:00.000Z",
    "elapsedMinutes": 47,
    "task": { "id": "clx...", "title": "Set up authentication module" },
    "project": { "id": "clx...", "name": "Client Portal Redesign" }
  }
}
```

**Response 200 — no active timer**
```json
{
  "success": true,
  "data": null
}
```

---

## POST /api/v1/timers/start

Start a timer against a task. If the user already has an active timer, it is automatically stopped and a time entry is created for the previous task before the new timer starts.

**Roles**: All authenticated.

**Request**
```json
{
  "taskId": "clx..."
}
```

**Response 201**
```json
{
  "success": true,
  "data": {
    "userId": "clx...",
    "taskId": "clx...",
    "projectId": "clx...",
    "startedAt": "2026-04-01T10:00:00.000Z",
    "previousTimerStopped": true,
    "previousTimeEntry": {
      "id": "clx...",
      "taskId": "clx...",
      "durationMinutes": 47
    }
  }
}
```

**Side effects**: A BullMQ job `timer-alert` is enqueued with a delay of 8 hours. The job checks whether the timer is still active at execution time — if not, it does nothing.

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 404 | `TASK_NOT_FOUND` | Task ID does not exist or caller lacks project access |
| 422 | `TASK_ARCHIVED` | Cannot start timer against an archived task |

---

## POST /api/v1/timers/stop

Stop the caller's active timer and create a time entry.

**Roles**: All authenticated.

**Request** (optional — override description)
```json
{
  "description": "Implemented JWT strategy and refresh token rotation",
  "isBillable": true
}
```

**Response 200**
```json
{
  "success": true,
  "data": {
    "timeEntry": {
      "id": "clx...",
      "taskId": "clx...",
      "projectId": "clx...",
      "userId": "clx...",
      "description": "Implemented JWT strategy and refresh token rotation",
      "startTime": "2026-04-01T09:00:00.000Z",
      "endTime": "2026-04-01T10:47:00.000Z",
      "durationMinutes": 107,
      "isManual": false,
      "isBillable": true,
      "date": "2026-04-01",
      "createdAt": "2026-04-01T10:47:00.000Z"
    }
  }
}
```

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 404 | `NO_ACTIVE_TIMER` | Caller has no running timer |

---

## GET /api/v1/time-entries

List the caller's own time entries with optional filters.

**Roles**: All authenticated (own entries only).

**Query params**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `projectId` | string | — | Filter by project |
| `taskId` | string | — | Filter by task |
| `dateFrom` | ISO date | — | Start of date range |
| `dateTo` | ISO date | — | End of date range |
| `isBillable` | boolean | — | Filter billable/non-billable |
| `page` | int | 1 | Page number |
| `limit` | int | 50 | Per page (max 200) |

**Response 200**
```json
{
  "success": true,
  "data": [
    {
      "id": "clx...",
      "taskId": "clx...",
      "projectId": "clx...",
      "description": "Implemented JWT strategy",
      "startTime": "2026-04-01T09:00:00.000Z",
      "endTime": "2026-04-01T10:47:00.000Z",
      "durationMinutes": 107,
      "isManual": false,
      "isBillable": true,
      "date": "2026-04-01",
      "isLocked": false,
      "task": { "id": "clx...", "title": "Set up authentication module" },
      "project": { "id": "clx...", "name": "Client Portal Redesign" },
      "createdAt": "2026-04-01T10:47:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 50, "total": 23 }
}
```

**Note**: `isLocked: true` when `date < now() - 7 days`. Locked entries cannot be edited.

---

## GET /api/v1/projects/:projectId/time-entries

List time entries for a project. Super Admin and Project Lead see all members' entries. Developers see only their own.

**Roles**: All authenticated (scoped).

**Query params**: Same as GET /time-entries, plus:
| Param | Type | Description |
|-------|------|-------------|
| `userId` | string | Filter by specific developer (Super Admin + Project Lead only) |
| `weekOf` | ISO date | Return entries for the week containing this date |

**Response 200**: Same shape as GET /time-entries.

---

## POST /api/v1/time-entries

Create a manual time entry.

**Roles**: All authenticated.

**Request**
```json
{
  "taskId": "clx...",
  "date": "2026-04-01",
  "startTime": "2026-04-01T09:00:00.000Z",
  "endTime": "2026-04-01T10:30:00.000Z",
  "description": "Fixed auth bug",
  "isBillable": true
}
```

**Required fields**: `taskId`, `date`, `startTime`, `endTime`

**Overlap check**: Service checks for existing entries by the same user where `[startTime, endTime]` overlaps any existing `[startTime, endTime]` on the same date. Returns 422 if overlap detected.

**Response 201**: Full time entry object (same shape as GET entry).

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 422 | `TIME_OVERLAP` | Entry overlaps an existing entry for this user |
| 422 | `FUTURE_DATE` | Entry date is in the future |
| 404 | `TASK_NOT_FOUND` | Task ID does not exist or caller lacks access |

---

## PATCH /api/v1/time-entries/:id

Update a time entry. Only the owner can edit. Entries older than 7 days are locked (returns 403).

**Roles**: All authenticated (own entries only).

**Request** (all fields optional)
```json
{
  "description": "Updated description",
  "startTime": "2026-04-01T09:30:00.000Z",
  "endTime": "2026-04-01T10:30:00.000Z",
  "isBillable": false
}
```

**Response 200**: Updated time entry object.

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 403 | `ENTRY_LOCKED` | Entry date is older than 7 calendar days |
| 422 | `TIME_OVERLAP` | Updated time range overlaps another entry |

---

## GET /api/v1/projects/:projectId/time-summary

Get weekly time summary for a project — total hours per developer per project for the given week.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD` (own project), `DEVELOPER` (own summary only).

**Query params**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `weekOf` | ISO date | Current week | Any date within the desired week (week = Mon–Sun) |

**Response 200**
```json
{
  "success": true,
  "data": {
    "weekStart": "2026-03-30",
    "weekEnd": "2026-04-05",
    "project": { "id": "clx...", "name": "Client Portal Redesign" },
    "members": [
      {
        "user": { "id": "clx...", "name": "Ahmad Farhan", "avatarUrl": null },
        "totalMinutes": 2460,
        "billableMinutes": 2100,
        "nonBillableMinutes": 360,
        "totalHours": "41.00",
        "byDay": {
          "2026-03-30": 480,
          "2026-03-31": 510,
          "2026-04-01": 490,
          "2026-04-02": 490,
          "2026-04-03": 490,
          "2026-04-04": 0,
          "2026-04-05": 0
        }
      }
    ],
    "projectTotal": {
      "totalMinutes": 4920,
      "billableMinutes": 4200,
      "totalHours": "82.00"
    }
  }
}
```

**Note**: Developers receive only their own row in `members`. Project Leads and Super Admin receive all members' rows.
