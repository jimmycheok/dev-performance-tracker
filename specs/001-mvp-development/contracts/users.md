# API Contract: Users

**Base path**: `/api/v1/users`
**Auth**: All endpoints require `Authorization: Bearer <access_token>`.

---

## GET /api/v1/users

List all users. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Query params**
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | int | 1 | Page number |
| `limit` | int | 20 | Items per page (max 100) |
| `role` | enum | — | Filter by `SUPER_ADMIN`, `PROJECT_LEAD`, `DEVELOPER` |
| `isActive` | boolean | — | Filter by active status |
| `search` | string | — | Search by name or email |

**Response 200**
```json
{
  "success": true,
  "data": [
    {
      "id": "clx...",
      "name": "Jimmy Cheok",
      "email": "jimmy@appbaystudio.com",
      "role": "SUPER_ADMIN",
      "isActive": true,
      "avatarUrl": null,
      "createdAt": "2026-03-31T00:00:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 5 }
}
```

---

## POST /api/v1/users

Create a new user account. Super Admin only. Sends an invitation email with a 24-hour password setup link.

**Roles**: `SUPER_ADMIN`

**Request**
```json
{
  "name": "Ahmad Farhan",
  "email": "farhan@appbaystudio.com",
  "role": "DEVELOPER"
}
```

**Response 201**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "name": "Ahmad Farhan",
    "email": "farhan@appbaystudio.com",
    "role": "DEVELOPER",
    "isActive": true,
    "avatarUrl": null,
    "createdAt": "2026-03-31T00:00:00.000Z"
  }
}
```

**Side effect**: `PasswordResetToken` created (used as invitation token). SES sends invitation email. If SES delivery fails, `emailDeliveryFailed: true` is included in response data — Super Admin can trigger resend.

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 409 | `EMAIL_TAKEN` | Email already registered |
| 422 | `INVALID_ROLE` | Role value not in enum |

---

## GET /api/v1/users/:id

Get a single user by ID. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "name": "Ahmad Farhan",
    "email": "farhan@appbaystudio.com",
    "role": "DEVELOPER",
    "isActive": true,
    "avatarUrl": null,
    "createdAt": "2026-03-31T00:00:00.000Z",
    "updatedAt": "2026-03-31T00:00:00.000Z"
  }
}
```

---

## PATCH /api/v1/users/:id

Update a user's name or role. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Request** (all fields optional)
```json
{
  "name": "Ahmad Farhan bin Razali",
  "role": "PROJECT_LEAD"
}
```

**Response 200**: Updated user object (same shape as GET).

---

## PATCH /api/v1/users/:id/status

Activate or deactivate a user account. Super Admin only. Deactivating immediately revokes all refresh tokens.

**Roles**: `SUPER_ADMIN`

**Request**
```json
{
  "isActive": false
}
```

**Response 200**: Updated user object.

**Side effects on deactivate**: All `RefreshToken` records for user set `isRevoked = true`. Active timer (if any) is stopped and a time entry is created.

---

## POST /api/v1/users/:id/resend-invitation

Resend the invitation email for a user who has not yet set their password. Super Admin only.

**Roles**: `SUPER_ADMIN`

**Request**: No body.

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Invitation resent." }
}
```

---

## GET /api/v1/users/me

Get the currently authenticated user's profile.

**Roles**: All authenticated users.

**Response 200**
```json
{
  "success": true,
  "data": {
    "id": "clx...",
    "name": "Jimmy Cheok",
    "email": "jimmy@appbaystudio.com",
    "role": "SUPER_ADMIN",
    "isActive": true,
    "avatarUrl": "https://dpt-uploads.s3.ap-southeast-1.amazonaws.com/avatars/clx....webp",
    "createdAt": "2026-03-31T00:00:00.000Z"
  }
}
```

---

## PATCH /api/v1/users/me

Update own name or password.

**Roles**: All authenticated users.

**Request** (all fields optional)
```json
{
  "name": "Jimmy Cheok Jr.",
  "currentPassword": "OldPassword123!",
  "newPassword": "NewPassword456!"
}
```

**Password change rules**: `currentPassword` is required when `newPassword` is provided. Changing password revokes all other refresh tokens (current session remains valid).

**Response 200**: Updated user object.

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 400 | `WRONG_CURRENT_PASSWORD` | `currentPassword` does not match |
| 422 | `PASSWORD_TOO_WEAK` | New password fails policy check |

---

## POST /api/v1/users/me/avatar

Get a presigned S3 URL to upload an avatar image. The client uploads directly to S3, then calls PATCH /users/me with the resulting URL.

**Roles**: All authenticated users.

**Request**
```json
{
  "fileName": "avatar.jpg",
  "contentType": "image/jpeg"
}
```

**Allowed content types**: `image/jpeg`, `image/png`, `image/webp`

**Response 200**
```json
{
  "success": true,
  "data": {
    "uploadUrl": "https://dpt-uploads.s3.amazonaws.com/avatars/clx...?X-Amz-Signature=...",
    "fileUrl": "https://dpt-uploads.s3.ap-southeast-1.amazonaws.com/avatars/clx....jpg"
  }
}
```

**Client flow**: PUT to `uploadUrl` with file bytes and `Content-Type` header → then PATCH `/api/v1/users/me` with `{ avatarUrl: fileUrl }`.
