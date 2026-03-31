# ADR-001: Turborepo Monorepo with pnpm Workspaces

**Status**: Accepted  
**Date**: 2026-03-31  
**Context**: DPT consists of a Next.js frontend, NestJS API, shared Prisma database package, shared types, and shared config. These packages have interdependencies and need coordinated builds.

## Decision

Use Turborepo with pnpm workspaces to manage the monorepo.

### Structure

```
apps/api       — NestJS 10 backend
apps/web       — Next.js 14 frontend
packages/database  — Prisma schema and generated types
packages/shared    — Shared enums and TypeScript types
packages/config    — Shared ESLint, TypeScript, and Prettier config
```

## Rationale

- **Single repo** avoids version drift between frontend and backend, especially for shared types.
- **Turborepo** provides build caching and parallel task execution, reducing CI time.
- **pnpm** enforces strict dependency isolation (no phantom dependencies) and uses content-addressable storage for disk efficiency.
- The `packages/database` package exports only Prisma-generated types (not the PrismaClient), preventing accidental import of Node.js modules into the browser bundle.

## Consequences

- All packages share a single `pnpm-lock.yaml`, ensuring consistent dependency resolution.
- Breaking changes in shared packages are caught immediately across all consumers.
- CI must install all workspace dependencies even when only one app changes (mitigated by Turborepo's cache).
