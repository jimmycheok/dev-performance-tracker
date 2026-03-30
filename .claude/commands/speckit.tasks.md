---
description: Generate an actionable, dependency-ordered tasks.md for the feature based on available design artifacts, with multi-developer collaboration support.
handoffs:
  - label: Analyze For Consistency
    agent: speckit.analyze
    prompt: Run a project analysis for consistency
    send: true
  - label: Implement Project
    agent: speckit.implement
    prompt: Start the implementation in phases
    send: true
  - label: Export to GitHub Issues
    agent: speckit.taskstoissues
    prompt: Convert tasks to GitHub issues with assignees and labels
    send: true
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Outline

1. **Setup**: Run `.specify/scripts/bash/check-prerequisites.sh --json` from repo root and parse FEATURE_DIR and AVAILABLE_DOCS list. All paths must be absolute. For single quotes in args like "I'm Groot", use escape syntax: e.g 'I'\''m Groot' (or double-quote if possible: "I'm Groot").

2. **Load design documents**: Read from FEATURE_DIR:
   - **Required**: plan.md (tech stack, libraries, structure), spec.md (user stories with priorities)
   - **Optional**: data-model.md (entities), contracts/ (API endpoints), research.md (decisions), quickstart.md (test scenarios), design-system.md (visual design decisions)
   - Note: Not all projects have all documents. Generate tasks based on what's available.
   - If design-system.md exists: Include design/styling tasks within relevant user story phases (e.g., "Apply design tokens", "Configure theme", "Implement component styles per design-system.md")

3. **Execute task generation workflow**:
   - Load plan.md and extract tech stack, libraries, project structure
   - Load spec.md and extract user stories with their priorities (P1, P2, P3, etc.)
   - If data-model.md exists: Extract entities and map to user stories
   - If contracts/ exists: Map endpoints to user stories
   - If research.md exists: Extract decisions for setup tasks
   - If design-system.md exists: Extract design tasks (theme setup, token configuration, component styling)
   - Generate tasks organized by user story (see Task Generation Rules below)
   - Generate dependency graph showing user story completion order
   - **Generate developer workstream assignments** (see Collaboration Rules below)
   - Create parallel execution examples per user story
   - Validate task completeness (each user story has all needed tasks, independently testable)

4. **Generate tasks.md**: Use `.specify/templates/tasks-template.md` as structure, fill with:
   - Correct feature name from plan.md
   - Phase 1: Setup tasks (project initialization)
   - Phase 2: Foundational tasks (blocking prerequisites for all user stories)
   - Phase 3+: One phase per user story (in priority order from spec.md)
   - Each phase includes: story goal, independent test criteria, tests (if requested), implementation tasks
   - Final Phase: Polish & cross-cutting concerns
   - All tasks must follow the strict checklist format (see Task Generation Rules below)
   - Clear file paths for each task
   - Dependencies section showing story completion order
   - Parallel execution examples per story
   - Implementation strategy section (MVP first, incremental delivery)

5. **Report**: Output path to generated tasks.md and summary:
   - Total task count
   - Task count per user story
   - Parallel opportunities identified
   - Independent test criteria for each story
   - Suggested MVP scope (typically just User Story 1)
   - Format validation: Confirm ALL tasks follow the checklist format (checkbox, ID, labels, file paths)
   - **Developer workstream summary**: How tasks can be split across N developers
   - **Collaboration warnings**: Any cross-story dependencies or shared file conflicts
   - Suggested next: `/speckit.taskstoissues` to export with assignees, or `/speckit.implement` to start

Context for task generation: $ARGUMENTS

The tasks.md should be immediately executable - each task must be specific enough that an LLM can complete it without additional context.

## Task Generation Rules

**CRITICAL**: Tasks MUST be organized by user story to enable independent implementation and testing.

**Tests are OPTIONAL**: Only generate test tasks if explicitly requested in the feature specification or if user requests TDD approach.

### Checklist Format (REQUIRED)

Every task MUST strictly follow this format:

```text
- [ ] [TaskID] [P?] [Story?] [DEV:name?] Description with file path
```

**Format Components**:

1. **Checkbox**: ALWAYS start with `- [ ]` (markdown checkbox)
2. **Task ID**: Sequential number (T001, T002, T003...) in execution order
3. **[P] marker**: Include ONLY if task is parallelizable (different files, no dependencies on incomplete tasks)
4. **[Story] label**: REQUIRED for user story phase tasks only
   - Format: [US1], [US2], [US3], etc. (maps to user stories from spec.md)
   - Setup phase: NO story label
   - Foundational phase: NO story label
   - User Story phases: MUST have story label
   - Polish phase: NO story label
5. **[DEV:name] marker**: OPTIONAL developer assignment for multi-developer collaboration
   - Format: [DEV:frontend], [DEV:backend], [DEV:fullstack], [DEV:devops], or specific names [DEV:alice]
   - Assigned based on task domain (see Collaboration Rules below)
   - Omit for single-developer projects
   - When $ARGUMENTS includes team info (e.g., "2 frontend devs, 1 backend dev"), generate role-based assignments
6. **Description**: Clear action with exact file path

**Examples**:

- ✅ CORRECT: `- [ ] T001 Create project structure per implementation plan`
- ✅ CORRECT: `- [ ] T005 [P] Implement authentication middleware in src/middleware/auth.py`
- ✅ CORRECT: `- [ ] T012 [P] [US1] Create User model in src/models/user.py`
- ✅ CORRECT: `- [ ] T014 [US1] Implement UserService in src/services/user_service.py`
- ✅ CORRECT: `- [ ] T012 [P] [US1] [DEV:backend] Create User model in src/models/user.py`
- ✅ CORRECT: `- [ ] T020 [P] [US2] [DEV:frontend] Build TaskList component in src/components/TaskList.tsx`
- ❌ WRONG: `- [ ] Create User model` (missing ID and Story label)
- ❌ WRONG: `T001 [US1] Create model` (missing checkbox)
- ❌ WRONG: `- [ ] [US1] Create User model` (missing Task ID)
- ❌ WRONG: `- [ ] T001 [US1] Create model` (missing file path)

### Task Organization

1. **From User Stories (spec.md)** - PRIMARY ORGANIZATION:
   - Each user story (P1, P2, P3...) gets its own phase
   - Map all related components to their story:
     - Models needed for that story
     - Services needed for that story
     - Endpoints/UI needed for that story
     - If tests requested: Tests specific to that story
   - Mark story dependencies (most stories should be independent)

2. **From Contracts**:
   - Map each contract/endpoint → to the user story it serves
   - If tests requested: Each contract → contract test task [P] before implementation in that story's phase

3. **From Data Model**:
   - Map each entity to the user story(ies) that need it
   - If entity serves multiple stories: Put in earliest story or Setup phase
   - Relationships → service layer tasks in appropriate story phase

4. **From Setup/Infrastructure**:
   - Shared infrastructure → Setup phase (Phase 1)
   - Foundational/blocking tasks → Foundational phase (Phase 2)
   - Story-specific setup → within that story's phase

### Phase Structure

- **Phase 1**: Setup (project initialization)
- **Phase 2**: Foundational (blocking prerequisites - MUST complete before user stories)
- **Phase 2.5**: Design System Setup (if design-system.md exists - theme config, tokens, base styles)
- **Phase 3+**: User Stories in priority order (P1, P2, P3...)
  - Within each story: Tests (if requested) → Models → Services → Endpoints → UI/Styling → Integration
  - Each phase should be a complete, independently testable increment
- **Final Phase**: Polish & Cross-Cutting Concerns

## Collaboration Rules

### Multi-Developer Task Assignment

When the user specifies team composition (via $ARGUMENTS or during interactive prompts), generate developer assignments:

**Auto-Assignment Logic**:

1. **Detect team composition** from user input:
   - Explicit: "Team: 2 frontend devs, 1 backend dev, 1 fullstack"
   - Implicit: "We have 3 developers" → assign as fullstack roles
   - None specified: Omit [DEV:] markers entirely (single-developer mode)

2. **Assign by task domain**:
   - **[DEV:backend]**: Models, services, API endpoints, database migrations, middleware, auth
   - **[DEV:frontend]**: Components, pages, styling, animations, responsive layout, design token integration
   - **[DEV:fullstack]**: Any task; prefer assigning cross-cutting tasks (integration, E2E tests)
   - **[DEV:devops]**: CI/CD, Docker, deployment configs, infrastructure
   - **[DEV:name]**: When specific names are provided, use them directly

3. **Balance workload**: Distribute tasks roughly equally across available developers. Count tasks per [DEV:] marker and rebalance if skew > 30%.

4. **Respect dependencies**: If Developer A's task blocks Developer B's task, document explicitly in the Dependencies section.

### Parallel Workstream Generation

After generating the full task list, append a **Developer Workstreams** section:

```markdown
## Developer Workstreams

### Workstream: [DEV:backend] — [Developer Name or Role]

**Focus**: Backend services, API, data layer
**Can start**: After Phase 2 (Foundational) completes
**Tasks**: T004, T005, T007, T012, T014, T021, T027
**Estimated scope**: [N] tasks across [M] user stories

### Workstream: [DEV:frontend] — [Developer Name or Role]

**Focus**: UI components, pages, styling, design system integration
**Can start**: After Phase 2 + Phase 2.5 (Design Setup) completes
**Tasks**: T006, T015, T016, T022, T023, T028
**Estimated scope**: [N] tasks across [M] user stories
**Depends on**: design-system.md must be generated before UI tasks

### Shared/Sequential Tasks

These tasks require coordination or cannot be parallelized:
- T001-T003: Setup (all developers, one at a time or mob session)
- T030-T032: Integration testing (after all stories complete)
```

### Collaboration Warnings

Generate warnings for potential conflicts:

- **Shared file conflicts**: If two tasks from different developers modify the same file, flag: `⚠️ CONFLICT: T012 [DEV:backend] and T015 [DEV:frontend] both modify src/types/user.ts — coordinate merge order`
- **Cross-story dependencies**: If a task in US2 depends on a specific task in US1 (not just the whole story), flag: `⚠️ DEPENDENCY: T020 [US2] requires T014 [US1] completion (shared UserService)`
- **Blocking bottlenecks**: If one developer's tasks block multiple other developers, flag: `⚠️ BOTTLENECK: [DEV:backend] T007 (auth middleware) blocks 5 tasks across US1, US2, US3`

### Single Developer Mode

If no team composition is specified:
- Omit all [DEV:] markers
- Omit Developer Workstreams section
- Keep all other collaboration-friendly features (user story independence, parallel markers, dependency warnings)
- The task list remains usable by a single developer working sequentially or using AI agents in parallel
