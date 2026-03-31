# ADR-002: JWT Access + Refresh Token Rotation with 8-Hour Inactivity Timeout

**Status**: Accepted  
**Date**: 2026-03-31  
**Context**: The application needs secure authentication that balances security with user experience. Sessions must expire after 8 hours of inactivity (FR-006).

## Decision

Use short-lived JWT access tokens (15 minutes) with long-lived JWT refresh tokens (7 days) stored as HttpOnly cookies. Implement token rotation on each refresh.

### Flow

1. Login returns an access token (in response body) and a refresh token (HttpOnly cookie).
2. The access token is stored in memory (Zustand) — never in localStorage.
3. When the access token expires, the frontend interceptor calls `POST /auth/refresh`.
4. The refresh endpoint verifies the JWT signature, checks the token ID (`jti`) against the database, rotates to a new token pair, and revokes the old refresh token.
5. If the refresh token's `issuedAt` is older than 8 hours, the refresh is rejected and the user must re-authenticate.

## Rationale

- **In-memory access tokens** prevent XSS theft — tokens are lost on page reload but seamlessly restored via the refresh cookie.
- **HttpOnly cookies** for refresh tokens prevent JavaScript access entirely.
- **Token rotation** ensures each refresh token is single-use. If a token is replayed (stolen), the legitimate user's next refresh fails, signaling compromise.
- **8-hour inactivity timeout** via `issuedAt` check requires no additional database columns. Since each refresh creates a new token with a current `issuedAt`, the timestamp naturally tracks last activity.

## Consequences

- Users experience seamless sessions for up to 8 hours of activity, with automatic token refresh every 15 minutes.
- After 8 hours of inactivity, users must re-login (intentional security measure).
- Full page reload triggers a refresh request before any API call succeeds (brief loading state).
