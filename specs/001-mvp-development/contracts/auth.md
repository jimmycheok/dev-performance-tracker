# API Contract: Authentication

**Base path**: `/api/v1/auth`
**Auth**: All endpoints below are **public** (`@Public()` decorator skips `JwtAuthGuard`).

---

## POST /api/v1/auth/login

Authenticate with email and password. Returns an access token (JSON body) and sets an HttpOnly refresh token cookie.

**Request**
```json
{
  "email": "user@appbaystudio.com",
  "password": "SecurePassword123!"
}
```

**Response 200**
```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "expiresIn": 900,
    "user": {
      "id": "clx...",
      "name": "Jimmy Cheok",
      "email": "jimmy@appbaystudio.com",
      "role": "SUPER_ADMIN",
      "avatarUrl": null
    }
  }
}
```

**Response cookies**
```
Set-Cookie: refreshToken=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/api/auth; Max-Age=604800
```

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 401 | `INVALID_CREDENTIALS` | Email not found or password incorrect |
| 401 | `ACCOUNT_INACTIVE` | User account deactivated by Super Admin |
| 429 | `RATE_LIMIT` | Too many login attempts |

---

## POST /api/v1/auth/refresh

Exchange the HttpOnly refresh token cookie for a new access token. Rotates the refresh token (old cookie invalidated, new one set).

**Request**: No body. Refresh token read from `refreshToken` cookie.

**Response 200**
```json
{
  "success": true,
  "data": {
    "accessToken": "<new-jwt>",
    "expiresIn": 900
  }
}
```

**Response cookies**: New `refreshToken` cookie replaces old one (same settings).

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 401 | `REFRESH_TOKEN_MISSING` | No refresh cookie present |
| 401 | `REFRESH_TOKEN_INVALID` | Token not in DB, revoked, or hash mismatch |
| 401 | `REFRESH_TOKEN_EXPIRED` | Token older than 7 days |

---

## POST /api/v1/auth/logout

Revoke all refresh tokens for the authenticated user and clear the refresh cookie. Requires valid access token.

**Auth**: Requires `Authorization: Bearer <access_token>`.

**Request**: No body.

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Logged out successfully" }
}
```

**Response cookies**: `refreshToken` cookie cleared.

---

## POST /api/v1/auth/forgot-password

Request a password reset email. Always returns 200 regardless of whether the email exists (prevents email enumeration).

**Request**
```json
{
  "email": "user@appbaystudio.com"
}
```

**Response 200**
```json
{
  "success": true,
  "data": { "message": "If that email is registered, a reset link has been sent." }
}
```

**Side effect**: If user exists and is active, a `PasswordResetToken` record is created and a reset email is sent via SES. Token expires in 24 hours.

**Rate limit**: 5 requests per hour per IP.

---

## POST /api/v1/auth/reset-password

Set a new password using the reset token from the email link.

**Request**
```json
{
  "userId": "clx...",
  "token": "<raw-token-from-email>",
  "newPassword": "NewSecurePassword123!"
}
```

**Password rules**: Minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number.

**Response 200**
```json
{
  "success": true,
  "data": { "message": "Password reset successfully. Please log in." }
}
```

**Side effects**: Token marked `isUsed = true`. All existing refresh tokens revoked (forces re-login on all devices).

**Errors**
| Status | Code | Condition |
|--------|------|-----------|
| 400 | `TOKEN_INVALID` | Token does not match DB record |
| 400 | `TOKEN_EXPIRED` | Token older than 24 hours |
| 400 | `TOKEN_USED` | Token already consumed |
| 422 | `PASSWORD_TOO_WEAK` | Password does not meet policy |
