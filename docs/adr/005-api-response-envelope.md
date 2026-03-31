# ADR-005: Consistent API Response Envelope

**Status**: Accepted  
**Date**: 2026-03-31  
**Context**: The frontend API client needs a predictable response shape to simplify data extraction and error handling.

## Decision

All API responses are wrapped in a standard envelope:

```json
{
  "success": true,
  "data": { ... },
  "pagination": { "page": 1, "limit": 20, "total": 100 }
}
```

Error responses follow a complementary structure:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request"
}
```

### Implementation

- A global `ResponseEnvelopeInterceptor` wraps all successful responses in `{ success: true, data }`.
- Controllers that return paginated data explicitly include `success: true` and a `pagination` property.
- The interceptor detects responses that already contain `success` and passes them through without double-wrapping.

## Rationale

- **Predictable data access**: The frontend always reads `response.data.data` for the payload, regardless of the endpoint.
- **Pagination consistency**: All list endpoints share the same pagination shape, enabling reusable table/list components.
- **Error uniformity**: NestJS's built-in exception filter already produces a consistent error shape; the envelope adds `success: true/false` symmetry.

## Consequences

- Every controller must either rely on the interceptor for wrapping or explicitly include `success: true` in its return value (for paginated/custom responses).
- The frontend API client interceptor can add centralized error handling based on the `success` field.
