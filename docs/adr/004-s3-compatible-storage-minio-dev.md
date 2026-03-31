# ADR-004: S3-Compatible Storage with MinIO for Development

**Status**: Accepted  
**Date**: 2026-03-31  
**Context**: The application needs file storage for user avatars and project supporting documents. The development environment should not depend on cloud services.

## Decision

Use the AWS S3 SDK (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) with a configurable endpoint, supporting both MinIO (local development) and AWS S3 (production).

### Configuration

- `S3_ENDPOINT`: MinIO URL for dev (`http://localhost:9000`), omitted for production (defaults to AWS).
- `S3_FORCE_PATH_STYLE`: `true` for MinIO (path-style addressing), `false` for AWS (virtual-hosted).
- `S3_BUCKET`: Same bucket name in both environments.

### Upload Flow

1. Frontend requests a presigned PUT URL from the API.
2. API generates a presigned URL with content type and size constraints.
3. Frontend uploads directly to S3/MinIO using the presigned URL.
4. Frontend confirms the upload to the API, which stores the file metadata.

## Rationale

- **Same SDK for dev and prod**: No code branching or mock layers needed. Only the endpoint configuration changes.
- **MinIO in Docker Compose**: Zero-cost local storage with full S3 API compatibility. Developers don't need AWS credentials.
- **Presigned URLs**: The API never handles file bytes, keeping the Node.js process lean and avoiding memory pressure from large uploads.

## Consequences

- The `docker-compose.yml` includes MinIO and an init container that creates the required bucket on startup.
- Production deployment requires an S3 bucket, IAM role/credentials, and the `S3_BUCKET` / `S3_REGION` environment variables.
- File size is enforced at the presigned URL level (50 MB max for documents) and by client-side validation.
