# API Contract: Projects

**Base path**: `/api/v1/projects`
**Auth**: All endpoints require `Authorization: Bearer <access_token>`.

---

## GET /api/v1/projects

List projects scoped by the caller's role. Super Admin sees all; Project Lead sees assigned projects; Developer sees assigned projects.

**Roles**: All authenticated.

**Query params**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | int | 1 | Page number |
| `limit` | int | 20 | Per page (max 100) |
| `status` | enum | — | Filter by ProjectStatus |
| `worth` | enum | — | Filter by HIGH, MEDIUM, LOW |
| `isArchived` | boolean | false | Include archived projects |
| `search` | string | — | Search by project name |

**Response 200**
```json
{
  "success": true,
  "data": [
    {
      "id": "clx...",
      "name": "Client Portal Redesign",
      "description": "Full redesign of the client dashboard.",
      "clientName": "Acme Corp",
      "status": "ACTIVE",
      "worth": "HIGH",
      "budget": "50000.00",
      "price": "80000.00",
      "startDate": "2026-04-01T00:00:00.000Z",
      "endDate": "2026-09-30T00:00:00.000Z",
      "isArchived": false,
      "projectLead": {
        "id": "clx...",
        "name": "Ahmad Farhan",
        "avatarUrl": null
      },
      "memberCount": 4,
      "createdAt": "2026-03-31T00:00:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 3 }
}
```

---

## POST /api/v1/projects

Create a new project. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Request**
```json
{
  "name": "Client Portal Redesign",
  "description": "Full redesign of the client dashboard.",
  "clientName": "Acme Corp",
  "status": "PLANNING",
  "worth": "HIGH",
  "budget": 50000.00,
  "price": 80000.00,
  "startDate": "2026-04-01",
  "endDate": "2026-09-30",
  "projectLeadId": "clx..."
}
```

**Required fields**: `name`, `worth`
**Optional**: all others

**Response 201**: Full project object (same shape as list item, plus full detail fields).

---

## GET /api/v1/projects/:id

Get a single project with full detail.

**Roles**: All authenticated (scoped — returns 404 if caller has no access).

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "name": "Client Portal Redesign",
    "description": "...",
    "clientName": "Acme Corp",
    "status": "ACTIVE",
    "worth": "HIGH",
    "budget": "50000.00",
    "price": "80000.00",
    "startDate": "2026-04-01T00:00:00.000Z",
    "endDate": "2026-09-30T00:00:00.000Z",
    "actualEndDate": null,
    "isArchived": false,
    "projectLead": { "id": "clx...", "name": "Ahmad Farhan", "avatarUrl": null },
    "members": [
      { "userId": "clx...", "name": "Siti Nabilah", "role": "DEVELOPER", "joinedAt": "2026-03-31T00:00:00.000Z" }
    ],
    "totalTimeLoggedMinutes": 2340,
    "createdAt": "2026-03-31T00:00:00.000Z",
    "updatedAt": "2026-03-31T00:00:00.000Z"
  }
}
```

---

## PATCH /api/v1/projects/:id

Update project fields. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Request** (all fields optional)
```json
{
  "name": "Updated Name",
  "status": "ACTIVE",
  "worth": "MEDIUM",
  "projectLeadId": "clx...",
  "endDate": "2026-12-31"
}
```

**Status transition rules** (enforced by service):
- `PLANNING → ACTIVE | CANCELLED`
- `ACTIVE → ON_HOLD | COMPLETED | CANCELLED`
- `ON_HOLD → ACTIVE | CANCELLED`
- `COMPLETED → (no further transitions)`
- `CANCELLED → (no further transitions)`

**Response 200**: Updated project object.

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 422 | `INVALID_STATUS_TRANSITION` | Attempted transition not in allowed map |

---

## DELETE /api/v1/projects/:id

Soft-archive a project. Sets `isArchived = true`. Data is preserved. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Project archived." }
}
```

---

## GET /api/v1/projects/:id/members

List current active members of a project.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD` (own project), `DEVELOPER` (assigned project).

**Response 200**
```json
{
  "success": true,
  "data": [
    {
      "userId": "clx...",
      "name": "Siti Nabilah",
      "email": "siti@appbaystudio.com",
      "role": "DEVELOPER",
      "avatarUrl": null,
      "joinedAt": "2026-03-31T00:00:00.000Z"
    }
  ]
}
```

---

## POST /api/v1/projects/:id/members

Add a user to a project.

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD` (own project only).

**Request**
```json
{
  "userId": "clx...",
  "role": "DEVELOPER"
}
```

**Response 201**
```json
{
  "success": true,
  "data": {
    "userId": "clx...",
    "projectId": "clx...",
    "role": "DEVELOPER",
    "joinedAt": "2026-03-31T00:00:00.000Z"
  }
}
```

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 409 | `ALREADY_MEMBER` | User is already an active member |
| 404 | `USER_NOT_FOUND` | User ID does not exist |

---

## DELETE /api/v1/projects/:id/members/:userId

Remove a user from a project (sets `removedAt`; row retained for history).

**Roles**: `SUPER_ADMIN`, `PROJECT_LEAD` (own project only).

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Member removed from project." }
}
```

---

## GET /api/v1/projects/:id/documents

List supporting documents attached to a project.

**Roles**: All authenticated (scoped to project access).

**Response 200**
```json
{
  "success": true,
  "data": [
    {
      "id": "clx...",
      "name": "Project Brief.pdf",
      "fileUrl": "https://...",
      "fileSize": 1048576,
      "mimeType": "application/pdf",
      "uploadedBy": { "id": "clx...", "name": "Jimmy Cheok" },
      "uploadedAt": "2026-03-31T00:00:00.000Z"
    }
  ]
}
```

---

## POST /api/v1/projects/:id/documents/upload-url

Get a presigned S3 URL to upload a supporting document. Client uploads directly to S3.

**Roles**: `SUPER_ADMIN`

**Request**
```json
{
  "fileName": "Project Brief.pdf",
  "contentType": "application/pdf",
  "fileSize": 1048576
}
```

**Allowed content types**: `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `image/png`, `image/jpeg`

**Max size**: 52,428,800 bytes (50MB)

**Response 200**
```json
{
  "success": true,
  "data": {
    "uploadUrl": "https://dpt-uploads.s3.amazonaws.com/projects/clx.../docs/clx...?...",
    "fileUrl": "https://dpt-uploads.s3.ap-southeast-1.amazonaws.com/projects/clx.../docs/clx....pdf",
    "documentId": "clx..."
  }
}
```

**Client flow**: PUT `uploadUrl` → then POST `/api/v1/projects/:id/documents/confirm` with `documentId`.

---

## POST /api/v1/projects/:id/documents/confirm

Confirm a successful S3 upload and persist the document record.

**Roles**: `SUPER_ADMIN`

**Request**
```json
{
  "documentId": "clx...",
  "name": "Project Brief.pdf"
}
```

**Response 201**: Full document object.

---

## DELETE /api/v1/projects/:id/documents/:documentId

Delete a supporting document (hard delete allowed — documents are not business-critical records).

**Roles**: `SUPER_ADMIN`

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Document deleted." }
}
```
