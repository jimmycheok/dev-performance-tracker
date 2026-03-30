# sdd-appbay-template

Spec-Driven Development (SDD) template for **APPBAY STUDIO SDN BHD**.

This repository is the base template that [Spec Kit](https://github.com/appbay-studio/sdd-appbay-template) uses to initialise every new project at Appbay Studio. When you run Spec Kit's init command on a fresh project, it copies this repo's structure — commands, templates, scripts, and the project constitution — so that every project starts with the same engineering standards and workflow.

## What's inside

```
.claude/
└── commands/                 # Spec Kit slash commands for Claude Code
    ├── speckit.specify.md        # /speckit.specify  — create feature specs
    ├── speckit.design.md         # /speckit.design   — generate design system (NEW)
    ├── speckit.plan.md           # /speckit.plan     — generate implementation plans
    ├── speckit.tasks.md          # /speckit.tasks    — generate task lists with collaboration support
    ├── speckit.implement.md      # /speckit.implement— execute tasks (design-aware)
    ├── speckit.clarify.md        # /speckit.clarify  — clarify ambiguous specs
    ├── speckit.analyze.md        # /speckit.analyze  — cross-artifact analysis
    ├── speckit.checklist.md      # /speckit.checklist— generate checklists
    ├── speckit.constitution.md   # /speckit.constitution — manage constitution
    └── speckit.taskstoissues.md  # /speckit.taskstoissues — export to GitHub Issues with assignees & milestones

.specify/
├── memory/
│   └── constitution.md       # Project constitution (filled from template)
├── templates/                # Markdown templates for all artifacts
│   ├── constitution-template.md
│   ├── spec-template.md          # Now includes Visual & UX Expectations section
│   ├── design-system-template.md # Design system artifact template (NEW)
│   ├── plan-template.md
│   ├── tasks-template.md         # Now includes collaboration & developer workstreams
│   ├── checklist-template.md
│   └── agent-file-template.md
├── guides/                   # Reference guides for design decisions (NEW)
│   └── design-system-guide.md    # Application-type design system selection guide
└── scripts/
    └── bash/                 # Helper scripts for feature creation & setup
```

## How it works

1. **Init** — Spec Kit copies this template into a new project repo.
2. **Constitution** — Run `/speckit.constitution` to fill in the constitution template with your organisation's engineering principles (already pre-filled with Appbay Studio defaults).
3. **Specify** — Describe a feature in natural language; `/speckit.specify` produces a structured spec including Visual & UX Expectations for UI features.
4. **Design** — Run `/speckit.design` to generate a design system with colors, typography, component patterns, and layout guidelines tailored to your application type.
5. **Plan** — `/speckit.plan` generates an implementation plan with design system integration and a constitution compliance check.
6. **Tasks** — `/speckit.tasks` breaks the plan into dependency-ordered, parallelisable tasks with optional developer assignments for multi-developer collaboration.
7. **Implement** — `/speckit.implement` executes tasks one by one, applying the design system for all UI work.
8. **Analyse & Clarify** — Use `/speckit.analyze` and `/speckit.clarify` at any stage to catch gaps.
9. **Export** — Use `/speckit.taskstoissues` to export tasks as GitHub Issues with assignees, labels, milestones, and dependency links.

## What's new

### Design System Integration

The template now includes a complete design workflow powered by `/speckit.design`:

- **Application-type aware**: Automatically selects the right design approach based on your project type:
  - **Client-facing apps**: shadcn/ui + Tailwind CSS + Framer Motion — modern, animated, illustrative
  - **Enterprise/Backoffice**: Carbon Design System — clean, structured, data-dense
  - **Internal tools**: shadcn/ui minimal + Tailwind — functional, fast, dark mode
- **Design system guide** at `.specify/guides/design-system-guide.md` provides typography pairings, color strategies, and animation guidelines per application type
- **Anti-pattern detection**: Flags common UI mistakes for each domain (e.g., AI purple gradients for B2B, dark-only for healthcare)
- **Design tokens**: Generates concrete CSS variables, color hex values, and spacing scales — no more generic UIs

### Multi-Developer Collaboration

Tasks now support parallel development across multiple team members:

- **Developer assignments**: Tasks can be tagged with `[DEV:role]` markers (e.g., `[DEV:backend]`, `[DEV:frontend]`)
- **Workstream generation**: Automatic per-developer task views showing what each person works on
- **Conflict detection**: Warns when two developers' tasks modify the same file
- **Dependency tracking**: Cross-developer blocking relationships are flagged
- **GitHub Issues export**: `/speckit.taskstoissues` now supports assignees, labels, milestones, and dependency links

## Appbay Studio Constitution

The constitution at `.specify/memory/constitution.md` encodes our non-negotiable engineering standards:

- **Spec before code** — no implementation without an approved spec
- **Simplicity over cleverness** — code a junior engineer can maintain
- **Client outcomes over technical elegance** — business value drives decisions
- **Security & data integrity** — validated at every system boundary
- **Auditability** — audit trails for all business-critical state changes

Plus standards for technology stack, code quality, testing (90% coverage, Playwright E2E), API design, security, Git workflow, domain-specific rules, performance, and documentation.

See the full constitution for details.

## Workflow for Teams

### Single Developer
```
/speckit.specify → /speckit.design → /speckit.plan → /speckit.tasks → /speckit.implement
```

### Multi-Developer Team
```
/speckit.specify → /speckit.design → /speckit.plan → /speckit.tasks (with team info) → /speckit.taskstoissues (with assignees)
```

Each developer then works on their assigned user stories/tasks in parallel.

## Usage

This repo is not meant to be cloned directly for project work. It is consumed by Spec Kit during project initialisation. To update the shared template:

1. Make changes on a feature branch.
2. Open a PR with at least 1 senior engineer review.
3. Merge to `main`.
4. New projects initialised after the merge will pick up the changes.

Existing projects are not automatically updated — propagate changes manually if needed.

## License

Internal use only — APPBAY STUDIO SDN BHD.
