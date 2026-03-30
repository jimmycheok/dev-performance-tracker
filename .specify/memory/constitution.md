<!--
  ============================================================
  SYNC IMPACT REPORT
  ============================================================
  Version change: N/A → 1.0.0 (initial creation)

  Principles established:
    1. Spec Before Code
    2. Simplicity Over Cleverness
    3. Client Outcomes Over Technical Elegance
    4. Security & Data Integrity
    5. Auditability

  Sections added:
    - Core Philosophy (5 principles)
    - Technology Stack Defaults
    - Code Quality Standards
    - Testing Standards
    - API Design Standards
    - Security Standards
    - Git & Collaboration Standards
    - Domain-Specific Guidelines
    - Performance Standards
    - Documentation Standards
    - AI Agent Behaviour Rules
    - Project Overrides
    - Governance

  Templates reviewed:
    - .specify/templates/plan-template.md ✅ compatible
      (Constitution Check section references constitution gates)
    - .specify/templates/spec-template.md ✅ compatible
      (User stories + requirements align with spec-before-code principle)
    - .specify/templates/tasks-template.md ✅ compatible
      (Phase structure supports test-first and incremental delivery)
    - .specify/templates/checklist-template.md ✅ compatible
    - .specify/templates/agent-file-template.md ✅ compatible

  Deferred items: None
  ============================================================
-->

# APPBAY STUDIO Project Constitution

> This constitution governs all AI-assisted development across
> APPBAY STUDIO SDN BHD projects. It is the authoritative source
> of truth for technical decisions, code quality standards, and
> engineering practices. All AI agents and engineers MUST adhere
> to these principles unless a project-level override is
> explicitly documented in the Project Overrides section.

## Core Philosophy

### I. Spec Before Code

No implementation begins without an approved spec. Vibe coding
is prohibited on client deliverables.

- Every feature MUST have a reviewed and approved specification
  before any code is written.
- Specifications follow the Spec Kit workflow: `/speckit.specify`
  then `/speckit.plan` then `/speckit.tasks` then implement.
- Ad-hoc prototyping is permitted only in isolated branches
  clearly labelled as spikes — never merged without a spec.

### II. Simplicity Over Cleverness

Write code that a junior engineer can read and maintain. If it
needs a comment to be understood, simplify it first.

- Prefer explicit over implicit patterns.
- Avoid abstractions until the third concrete use case demands
  one (Rule of Three).
- If a function name contains "and", split it.

### III. Client Outcomes Over Technical Elegance

Technical decisions MUST serve business value. Avoid
over-engineering.

- Choose the simplest solution that satisfies the requirement.
- Do not add features, configurability, or infrastructure that
  is not explicitly requested or clearly necessary.
- Measure success by client deliverables, not technical novelty.

### IV. Security & Data Integrity

Every feature touching user data, payments, or external APIs
MUST be reviewed for security implications before implementation.

- Input validation at every system boundary using Zod schemas.
- No raw SQL without security review — use Prisma parameterized
  queries.
- Never log PII (IC numbers, passport numbers, full card
  numbers).
- Secrets MUST use environment variables or AWS Secrets
  Manager/SSM — never committed to Git.

### V. Auditability

Changes to core business logic, financial records, energy data,
or property data MUST produce an audit trail.

- Every state transition (order status, invoice status) MUST be
  logged with timestamp, actor, and previous state.
- Financial calculations MUST use decimal arithmetic — never
  floating point for currency.
- Soft delete only for business records — never hard delete
  invoices, orders, or contracts.

## Technology Stack Defaults

These are the preferred stacks unless a project-level override
exists in the Project Overrides section.

### Frontend

- **Framework**: React (Next.js for SSR/SEO-sensitive projects,
  Vite for SPAs)
- **Language**: TypeScript — strict mode enabled, no `any` types
  without justification
- **Styling**: Tailwind CSS with a shared design token file per
  project
- **State Management**: React Query (TanStack Query) for server
  state; Zustand for local/global UI state
- **Forms**: React Hook Form + Zod for validation
- **Component Library**: shadcn/ui as the base; extend, don't
  override
- **Icons**: Lucide React
- **Charting**: Recharts for dashboards; Chart.js for standalone
  chart components

### Backend

- **Runtime**: Node.js (Express or Fastify) for REST APIs;
  NestJS for complex enterprise services
- **Language**: TypeScript throughout — shared types between
  frontend and backend where possible
- **ORM**: Prisma for relational databases; Mongoose only for
  legacy MongoDB projects
- **Authentication**: JWT with refresh token rotation; OAuth2 via
  Passport.js for third-party auth
- **File Uploads**: AWS S3 or compatible (e.g., Cloudflare R2) —
  never store files on the server
- **Background Jobs**: BullMQ with Redis; never use `setTimeout`
  for deferred work

### Database

- **Primary**: PostgreSQL for all new projects
- **Cache**: Redis for sessions, queues, and hot data
- **Search**: PostgreSQL full-text search for simple cases;
  Meilisearch for complex search UX
- **Migrations**: Prisma Migrate — all schema changes via
  migration files, never manual SQL on production

### Infrastructure & DevOps

- **Cloud**: AWS (primary); support for Azure on enterprise
  client requests
- **IaC**: Terraform — all infrastructure MUST be code-defined,
  no click-ops on production
- **CI/CD**: GitHub Actions for all pipelines
- **Containers**: Docker for all services; Docker Compose for
  local development
- **Secrets**: AWS Secrets Manager or SSM Parameter Store — no
  secrets in `.env` files committed to Git
- **Monitoring**: CloudWatch for AWS-native; Sentry for
  application error tracking
- **Deployment Targets**: AWS Lambda + API Gateway for
  serverless; EC2/ECS for long-running services

### Mobile (where applicable)

- **Framework**: React Native (Expo managed workflow)
- **Navigation**: Expo Router
- **API Communication**: Same REST API as web — no
  mobile-specific backends unless justified

## Code Quality Standards

### General

- All code MUST pass linting and type checks before a PR can be
  merged.
- **Linter**: ESLint with `@typescript-eslint` and
  `eslint-plugin-react` (frontend).
- **Formatter**: Prettier — config committed to repo, no
  exceptions.
- No `console.log` in production code — use a structured logger
  (e.g., `pino`, `winston`).
- No commented-out code committed to `main` — delete it or open
  a ticket.

### Naming Conventions

| Context              | Convention            | Example                |
|----------------------|-----------------------|------------------------|
| Variables & functions| camelCase             | `getUserById`          |
| React components     | PascalCase            | `ProjectDashboard`     |
| Files (components)   | PascalCase            | `ProjectDashboard.tsx` |
| Files (utils/services)| kebab-case           | `auth-service.ts`      |
| Database tables      | snake_case            | `solar_installations`  |
| Environment variables| SCREAMING_SNAKE_CASE  | `DATABASE_URL`         |
| Constants            | SCREAMING_SNAKE_CASE  | `MAX_RETRY_COUNT`      |
| CSS classes          | Tailwind utilities only| No custom class naming unless design tokens |

### File & Folder Structure

```text
src/
├── components/       # Shared UI components
│   └── ui/           # shadcn/ui base components (do not edit directly)
├── features/         # Feature-scoped modules (co-locate component, hook, service)
│   └── [feature]/
│       ├── components/
│       ├── hooks/
│       ├── services/
│       └── types.ts
├── lib/              # Third-party integrations and utilities
├── hooks/            # Shared custom hooks
├── services/         # Shared API/business logic services
├── types/            # Shared TypeScript types and interfaces
├── constants/        # App-wide constants
└── pages/ or app/    # Route-level components only
```

### Function & Component Rules

- Functions MUST do one thing — if a function name contains
  "and", split it.
- React components MUST NOT exceed 200 lines — extract
  sub-components.
- Custom hooks MUST start with `use` and encapsulate a single
  concern.
- All async functions MUST handle errors — no unhandled promise
  rejections.
- API service functions MUST be typed with request and response
  interfaces.

## Testing Standards

- **Unit tests** are required for all business logic, utility
  functions, and data transformations.
- **Integration tests** are required for all API endpoints.
- **E2E tests** are mandatory for every project — no exceptions.
  All user flows MUST be covered including auth, payments, form
  submissions, navigation, and error states.
- **Test framework**: Vitest for unit/integration; Playwright for
  E2E — Playwright is the only accepted E2E framework, no
  Cypress or alternatives.
- **Playwright requirements**: Tests MUST cover desktop and
  mobile viewports; run against at least Chromium and Firefox in
  CI; use Page Object Model (POM) pattern for maintainability;
  store fixtures and test data in `tests/fixtures/`.
- **Minimum coverage**: 90% across all projects — no exceptions
  for client-facing or internal tools. PRs that drop coverage
  below 90% MUST be automatically rejected by CI.
- Tests MUST be written alongside implementation, not after.
- Test files live adjacent to the code they test:
  `auth-service.ts` -> `auth-service.test.ts`.
- No mocking of the database in integration tests — use a test
  database with seeded data.

## API Design Standards

- All APIs are RESTful by default; GraphQL only when explicitly
  required by the client.
- Use resource-based URL naming: `/api/v1/projects`, not
  `/api/v1/getProjects`.
- HTTP verbs are semantic: GET reads, POST creates, PUT replaces,
  PATCH updates, DELETE removes.
- All responses MUST follow a consistent envelope:

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful",
  "pagination": { "page": 1, "limit": 20, "total": 150 }
}
```

- Error responses MUST include a human-readable `message` and a
  machine-readable `code`.
- All list endpoints MUST support pagination — never return
  unbounded lists.
- API versioning via URL prefix: `/api/v1/` — breaking changes
  require a new version.
- All endpoints MUST be documented (OpenAPI/Swagger spec
  generated from code).

## Security Standards

- **Authentication**: All protected routes require a valid JWT —
  validate on every request, not just login.
- **Authorization**: Implement role-based access control (RBAC) —
  never trust client-provided role claims.
- **Input validation**: Validate and sanitize all inputs at the
  API boundary using Zod schemas.
- **SQL Injection**: Use Prisma's parameterized queries only —
  raw SQL is prohibited without a security review.
- **XSS**: Sanitize any user-generated content rendered as HTML
  using DOMPurify.
- **CORS**: Whitelist allowed origins explicitly — wildcard `*`
  is forbidden in production.
- **Rate Limiting**: Apply rate limiting to all public-facing
  endpoints (`express-rate-limit` or API Gateway throttling).
- **Secrets**: Rotate secrets on suspected compromise immediately
  — document rotation procedure in project runbook.
- **Dependencies**: Run `npm audit` in CI — fail build on
  high/critical vulnerabilities unless explicitly suppressed with
  justification.
- **PII**: Never log personally identifiable information (IC
  numbers, passport numbers, full card numbers).

## Git & Collaboration Standards

### Branching Strategy

- `main` — production-ready code only; protected, requires PR
  approval.
- `develop` — integration branch for ongoing work (optional,
  used on larger teams).
- `feature/<feature-name>` — new features (Spec Kit
  auto-creates these).
- `fix/<issue-description>` — bug fixes.
- `hotfix/<issue-description>` — emergency production fixes.

### Commit Messages (Conventional Commits)

```
feat: add solar quotation PDF export
fix: correct panel capacity calculation for hybrid systems
chore: upgrade Prisma to 5.x
docs: update API endpoint documentation
refactor: extract energy yield calculator into shared utility
test: add integration tests for quotation service
```

### Pull Request Rules

- Every PR MUST reference a spec feature or GitHub Issue.
- PR description MUST include: what changed, why, and how to
  test it.
- Minimum 1 reviewer approval required before merge.
- All CI checks MUST pass — no force merges.
- Delete branches after merge.
- PRs SHOULD be small and focused — aim for under 400 lines
  changed.

## Domain-Specific Guidelines

### ERP & Business Platforms

- All financial calculations MUST use decimal arithmetic — never
  floating point for currency.
- Every state transition (order status, invoice status) MUST be
  logged with timestamp, actor, and previous state.
- Soft delete only for business records — never hard delete
  invoices, orders, or contracts.
- Multi-tenancy: always scope queries by `organizationId` —
  enforce at service layer, not just UI.

### Solar & Energy Platforms (Luna Energy / Renewable)

- All energy yield calculations MUST reference the source formula
  and constants in code comments.
- System sizing recommendations MUST display assumptions
  (irradiance value, system losses %, panel degradation rate).
- Quotation data MUST be version-controlled — once sent to a
  customer, a quotation snapshot is immutable.
- Integration with TNB/utility APIs MUST handle rate limits and
  fallback gracefully.
- Units MUST be explicit in variable names: `peakPowerKWp`,
  `annualYieldKWh`, `pricePerWp`.

### E-Commerce Platforms

- Payment integrations (Billplz, iPay88, Stripe) MUST never log
  card data or raw payment payloads.
- Inventory updates on order placement MUST be atomic
  transactions — prevent overselling.
- All price calculations MUST happen server-side —
  client-submitted prices are never trusted.
- Cart and session data MUST have TTL — expire abandoned carts
  after 24 hours.

### PropTech Platforms

- Property listing data MUST include source and last-verified
  timestamp.
- Any integration with NAPIC, HBA, or IQI data MUST comply with
  their data usage terms.
- Map-heavy features MUST lazy-load and implement viewport-based
  data fetching.
- Agent/broker identity verification steps MUST be clearly
  separated from listing creation.

### Device & IoT Platforms (Energeek-style)

- Device state MUST always reflect last-known state with a
  `lastSeenAt` timestamp.
- Commands sent to devices MUST be queued and acknowledged —
  fire-and-forget is not acceptable.
- Protocol adapters (KNX, BACnet, MQTT) MUST be isolated behind
  an abstraction layer.
- Device data ingestion pipelines MUST be idempotent — duplicate
  payloads MUST NOT corrupt state.

## Performance Standards

- API response time target: p95 < 500ms for read endpoints;
  p95 < 1000ms for write endpoints.
- Frontend bundle size: < 200KB initial JS (gzipped) —
  code-split aggressively.
- Images MUST be served in WebP format with responsive `srcset`.
- Database queries MUST NOT perform N+1 — use `include`/`select`
  in Prisma to eager load.
- Implement caching for frequently read, rarely updated data
  (e.g., product catalogs, tariff rates).
- Use `Suspense` and skeleton loaders for async UI — no
  full-page loading spinners.

## Documentation Standards

- Every project MUST have a `README.md` covering: project
  purpose, local setup, environment variables, deployment steps.
- Every API endpoint MUST have an OpenAPI annotation.
- Every non-obvious business rule MUST have an inline comment
  explaining the **why**, not the what.
- Architecture Decision Records (ADRs) MUST be written for major
  technical decisions and stored in `docs/adr/`.
- A `CHANGELOG.md` MUST be maintained for client-facing releases
  using Keep a Changelog format.

## AI Agent Behaviour Rules

When working with AI coding agents (Claude Code, GitHub Copilot,
Cursor, etc.):

- The AI MUST read this constitution at the start of every
  session before writing any code.
- The AI MUST NOT introduce new dependencies without listing them
  and their justification in the plan.
- The AI MUST NOT modify `.specify/memory/constitution.md` unless
  explicitly instructed to by the Spec Owner.
- The AI MUST NOT hard-code credentials, environment-specific
  URLs, or secrets — always use environment variables.
- The AI MUST ask for clarification rather than assume when a
  requirement is ambiguous.
- The AI MUST generate tests alongside implementation — not as an
  afterthought.
- The AI MUST follow the established folder structure and naming
  conventions even if its default would differ.
- If the AI detects a conflict between the spec and this
  constitution, it MUST flag it before proceeding.

## Project Overrides

> Use this section to document project-specific deviations from
> the defaults above. Every override MUST include the reason and
> the engineer who approved it.

| Project | Override | Reason | Approved By |
|---------|----------|--------|-------------|
| Luna Energy v1 | No E2E tests for MVP | Time-to-market constraint; to be added post-launch | Shi Hao |

## Governance

- This constitution is owned by **APPBAY STUDIO Engineering
  Lead**.
- Changes require a PR with at least 1 senior engineer review.
- The constitution is reviewed at the start of each new major
  project.
- Client-specific constraints that conflict with this
  constitution MUST be escalated — not silently ignored.
- Amendment procedure: propose change via PR, include rationale,
  obtain senior engineer approval, update version and date.
- Version follows semantic versioning: MAJOR for
  backward-incompatible governance changes, MINOR for new
  sections or material expansions, PATCH for clarifications and
  typo fixes.
- Compliance is verified during the Constitution Check gate in
  every implementation plan.

**Version**: 1.0.0 | **Ratified**: 2026-02-21 | **Last Amended**: 2026-02-21
