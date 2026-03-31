# Quickstart: Developer Performance Tracker — Local Development

**Branch**: `001-mvp-development`
**Stack**: Turborepo + pnpm | NestJS 10 | Next.js 14 | PostgreSQL 15 | Redis 7

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20 LTS | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| pnpm | 9+ | `npm install -g pnpm@9` |
| Docker Desktop | Latest | [docker.com](https://docker.com) |
| Git | Any | — |
| AWS CLI | 2.x | Optional — only needed for S3/SES in dev |

---

## 1. Clone and Install

```bash
git clone https://github.com/jimmycheok/dev-performance-tracker.git
cd dev-performance-tracker

# Install all workspace dependencies
pnpm install
```

---

## 2. Environment Variables

Copy the example env file and fill in values:

```bash
cp .env.example .env.local
```

**Required for local development:**

```bash
# .env.local (gitignored)

# ─── Database ───────────────────────────────────────────
DATABASE_URL="postgresql://dpt:dpt_local_pass@localhost:5432/dpt_dev"

# ─── Redis ──────────────────────────────────────────────
REDIS_URL="redis://localhost:6379"

# ─── JWT ────────────────────────────────────────────────
# Generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET="<generate-64-byte-hex>"
JWT_REFRESH_SECRET="<generate-different-64-byte-hex>"

# ─── API ────────────────────────────────────────────────
API_PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"

# ─── Next.js ────────────────────────────────────────────
NEXT_PUBLIC_API_URL="http://localhost:3001"

# ─── AWS S3 (optional in dev — see Mock S3 below) ──────
AWS_REGION="ap-southeast-1"
AWS_ACCESS_KEY_ID="<your-access-key>"
AWS_SECRET_ACCESS_KEY="<your-secret-key>"
S3_BUCKET_NAME="dpt-uploads-dev"

# ─── AWS SES (optional in dev — emails log to console) ──
SES_FROM_EMAIL="noreply@appbaystudio.com"

# ─── App ────────────────────────────────────────────────
APP_URL="http://localhost:3000"
```

**Local dev tip**: In `development` mode, the email service falls back to logging emails to the console instead of sending via SES. File uploads fall back to local storage if `AWS_ACCESS_KEY_ID` is not set.

---

## 3. Start Infrastructure

PostgreSQL runs **locally** (not in Docker). Redis runs in Docker.

### PostgreSQL (local)

Ensure PostgreSQL 15 is installed and running locally, then create the database and user:

```bash
createdb dpt_dev
psql -c "CREATE USER dpt WITH PASSWORD 'dpt_local_pass';"
psql -c "GRANT ALL PRIVILEGES ON DATABASE dpt_dev TO dpt;"
```

If your local Postgres uses a different superuser (e.g. your macOS username), prefix with `psql -U <your-superuser>`.

### Redis (Docker)

```bash
# Start Redis only
docker compose up -d

# Verify container is running
docker compose ps
```

**`docker-compose.yml`** (at repo root):
```yaml
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  redis_data:
```

---

## 4. Database Setup

```bash
# Generate Prisma client
pnpm db:generate

# Run migrations (creates all Phase 1 tables)
pnpm db:migrate

# Optional: Seed with test data
pnpm db:seed
```

**Seed creates**:
- 1 Super Admin: `admin@appbaystudio.com` / `Admin1234!`
- 1 Project Lead: `lead@appbaystudio.com` / `Lead1234!`
- 2 Developers: `dev1@appbaystudio.com`, `dev2@appbaystudio.com` / `Dev1234!`
- 1 sample project with tasks across all Kanban columns

---

## 5. Start Development Servers

```bash
# Start all apps in watch mode (API + Web)
pnpm dev
```

This runs:
- **API**: `http://localhost:3001` (NestJS with hot reload)
- **Web**: `http://localhost:3000` (Next.js with Fast Refresh)

To run only one app:
```bash
# API only
pnpm --filter @dpt/api dev

# Web only
pnpm --filter @dpt/web dev
```

---

## 6. Verify Setup

1. Open `http://localhost:3000` — login page should appear
2. Log in with `admin@appbaystudio.com` / `Admin1234!`
3. You should see the project list page
4. Navigate to a project → Kanban board should load

**API health check:**
```bash
curl http://localhost:3001/api/v1/health
# Expected: {"status":"ok","timestamp":"..."}
```

**API docs (Swagger):**
```
http://localhost:3001/api/docs
```

---

## 7. Running Tests

```bash
# All tests (unit + integration + E2E)
pnpm test

# Unit + integration tests only
pnpm --filter @dpt/api test
pnpm --filter @dpt/web test

# E2E tests (Playwright)
pnpm --filter @dpt/web test:e2e

# E2E with UI (interactive)
pnpm --filter @dpt/web test:e2e --ui

# Coverage report
pnpm test:coverage
```

**Integration tests** require a running PostgreSQL database. A separate test database is created automatically:
```bash
DATABASE_URL="postgresql://dpt:dpt_local_pass@localhost:5432/dpt_test"
```

---

## 8. Useful Commands

```bash
# Build all packages and apps
pnpm build

# Type check all workspaces
pnpm type-check

# Lint all workspaces
pnpm lint

# Format with Prettier
pnpm format

# Add a new Prisma migration
cd packages/database
npx prisma migrate dev --name <migration-name>

# Open Prisma Studio (DB GUI)
cd packages/database
npx prisma studio

# Reset DB (drops all data + re-migrates + re-seeds)
pnpm db:reset

# Install a package in a specific workspace
pnpm --filter @dpt/api add <package>
pnpm --filter @dpt/web add <package>
pnpm --filter @dpt/database add <package>
```

---

## 9. Project Scripts Reference

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in watch mode |
| `pnpm build` | Build all packages and apps |
| `pnpm test` | Run all tests |
| `pnpm test:coverage` | Run tests with coverage report |
| `pnpm lint` | Lint all workspaces |
| `pnpm type-check` | TypeScript check all workspaces |
| `pnpm format` | Prettier format all files |
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:migrate` | Run pending migrations |
| `pnpm db:seed` | Seed development data |
| `pnpm db:reset` | Drop + migrate + seed |

---

## 10. Troubleshooting

**Port already in use:**
```bash
# Find and kill the process on port 3001
lsof -ti:3001 | xargs kill -9
```

**Prisma client out of date:**
```bash
pnpm db:generate
# Then restart the API
```

**Database connection refused:**
```bash
# Check local PostgreSQL is running
pg_isready -h localhost -p 5432

# macOS (Homebrew)
brew services start postgresql@15

# Linux (systemd)
sudo systemctl start postgresql
```

**pnpm workspace install fails:**
```bash
# Clear node_modules and reinstall
find . -name "node_modules" -type d -prune -exec rm -rf {} +
pnpm install
```

**Next.js hydration mismatch on Kanban:**
This is expected on first load if dnd-kit isn't wrapped properly. Ensure all Kanban components have `'use client'` directive at the top.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (localhost:3000)                                        │
│  Next.js 14 App Router + shadcn/ui + TanStack Query             │
└─────────────────────────┬───────────────────────────────────────┘
                          │ REST + SSE (localhost:3001)
┌─────────────────────────▼───────────────────────────────────────┐
│  NestJS 10 API (localhost:3001)                                  │
│  Auth | Users | Projects | Tasks | Time Logging                  │
│  ├── PostgreSQL (localhost:5432)  ← Prisma ORM                  │
│  ├── Redis (localhost:6379)       ← BullMQ jobs                 │
│  └── AWS S3 / Local storage      ← File uploads                 │
└─────────────────────────────────────────────────────────────────┘
```
