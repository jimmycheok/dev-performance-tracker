# Feature Specification: MVP Development — Phase 1

**Feature Branch**: `001-mvp-development`  
**Created**: 2026-03-31  
**Status**: Draft  
**Input**: User description: "focus on MVP development"

---

## Overview

Phase 1 establishes the foundational core of the Developer Performance Tracker (DPT) — Appbay Studio's internal platform for managing projects, tracking developer time, and coordinating task workflows. This MVP delivers immediate operational value by replacing ad-hoc time-tracking and task management with a single, role-aware platform that all three team roles (Super Admin / CTO, Project Lead, Developer) can use daily.

**Phase 1 Scope**: Authentication & User Management, Project Management, Kanban Task Board, and Time Logging.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Developer Logs Time on a Task (Priority: P1)

A developer opens the platform, sees their assigned projects and tasks, and logs time against a task — either by starting a timer with one click or entering a manual time entry retroactively. The developer can also move their tasks across Kanban columns as work progresses.

**Why this priority**: Time logging is the single most frequent daily action. Every other module depends on time data being captured accurately. Without this, the platform has no core value proposition.

**Independent Test**: A developer account can be created, assigned to a project, given a task, and successfully log time (timer or manual) — all without any other Phase 1 feature being present. Delivers: a timestamped, billable/non-billable time record linked to a task.

**Acceptance Scenarios**:

1. **Given** a developer is logged in and has an active task, **When** they click "Start Timer", **Then** a timer begins running and is visible in the top navigation bar for the remainder of their session.
2. **Given** a developer has an active timer running, **When** they click "Stop", **Then** the elapsed time is saved as a time entry linked to the task with the correct duration.
3. **Given** a developer already has an active timer, **When** they start a new timer on a different task, **Then** the previous timer is automatically stopped and saved before the new one begins.
4. **Given** a developer wants to log past work, **When** they submit a manual time entry with date, duration, and task, **Then** the entry is saved and appears in the project's time log.
5. **Given** a developer's task is in Backlog, **When** they drag the Kanban card to "In Progress", **Then** the card moves to the new column and the status change is recorded.

---

### User Story 2 — Project Lead Manages a Project and Its Developers (Priority: P2)

A Project Lead views their assigned projects, adds or removes developers, creates and manages tasks on the Kanban board, and monitors time logged across their team.

**Why this priority**: Project Leads are the operational hub — they own the task board and developer roster. This story makes the platform useful as a management tool, not just a time logger.

**Independent Test**: A Project Lead account is assigned to a project and can create a task, assign it to a developer, and view that developer's time entries — all independently demonstrable.

**Acceptance Scenarios**:

1. **Given** a Project Lead is assigned to a project, **When** they open the project, **Then** they see the full Kanban board, member list, and time summary for that project only.
2. **Given** a Project Lead is on their project's member management screen, **When** they add a developer by selecting from the available user list, **Then** that developer gains access to the project and can log time against it.
3. **Given** a Project Lead creates a new task with a title, description, assignee, priority, and due date, **When** they save it, **Then** the task appears in the Backlog column and is visible to the assigned developer.
4. **Given** a Project Lead views the time log for their project, **When** they filter by a specific developer, **Then** they see only that developer's time entries with date, duration, task, and billable status.
5. **Given** a Project Lead tries to access a project they are not assigned to, **When** they navigate to that project URL, **Then** they are shown an access-denied message.

---

### User Story 3 — Super Admin Creates and Governs Projects (Priority: P3)

The Super Admin (CTO/HOD) creates new projects with full details, assigns a Project Lead, manages all users and their roles, and has visibility across all projects in the system.

**Why this priority**: The Super Admin is the platform owner and must be able to bootstrap the system — create users, create projects, and assign leads — before any other role can operate. However, this is P3 because it is a setup/governance action performed infrequently, not a daily workflow.

**Independent Test**: Super Admin can create a project, create a developer user, assign a Project Lead, and view all projects — demonstrable before any developer logs a single minute.

**Acceptance Scenarios**:

1. **Given** the Super Admin is on the project creation screen, **When** they submit a project with name, description, price, budget, start/end dates, worth (HIGH/MEDIUM/LOW), and optional client name, **Then** the project is created in PLANNING status and visible in the project list.
2. **Given** a project exists without a Project Lead, **When** the Super Admin assigns one, **Then** that user gains Project Lead access to the project and is notified.
3. **Given** the Super Admin is on the user management screen, **When** they create a new user with name, email, and role, **Then** the user receives an email to set their password and can log in.
4. **Given** the Super Admin views the all-projects list, **When** they look at the project cards, **Then** each card shows the project worth badge (HIGH/MEDIUM/LOW), status, Project Lead name, and budget summary.
5. **Given** the Super Admin changes a project's status to CANCELLED, **When** they confirm the action, **Then** the project is marked cancelled but all associated data (tasks, time entries) remains accessible.

---

### User Story 4 — Secure Login and Role-Based Access (Priority: P1)

Any team member can log in securely and is automatically shown only the views and actions their role permits. Unauthorised access to restricted features is blocked at every level.

**Why this priority**: Without authentication and role enforcement, no other story is viable. This is foundational infrastructure from a user perspective — a team member's first interaction with the system.

**Independent Test**: Three accounts (Super Admin, Project Lead, Developer) can each log in and the UI visibly presents only role-appropriate navigation and actions. Fully testable without any project data.

**Acceptance Scenarios**:

1. **Given** a registered user enters correct credentials, **When** they submit the login form, **Then** they are authenticated and redirected to their role-appropriate home screen.
2. **Given** a user enters incorrect credentials three times, **When** they attempt a fourth login, **Then** they are shown a clear error and may attempt password reset via email.
3. **Given** a logged-in developer, **When** they navigate the UI, **Then** they cannot see user management, project creation, or performance review sections — those navigation items are absent entirely.
4. **Given** a logged-in user's session is inactive for the standard timeout period, **When** they attempt an action, **Then** they are redirected to the login screen and must re-authenticate.
5. **Given** a user requests a password reset, **When** they click the link in the email, **Then** they can set a new password and log in with it within 24 hours of the link being issued.

---

### Edge Cases

- What happens when a developer starts a timer and their browser crashes or session expires before they stop it? (Timer should persist and continue running server-side; developer can manually stop or edit it.)
- What happens when two Project Leads attempt to add the same developer to a project simultaneously?
- What happens when a task is archived or deleted while a developer has an active timer running against it?
- What happens when a developer drags a Kanban card at the same time a Project Lead moves it to a different column? → Last write wins; no conflict warning is shown. Both moves are recorded in TaskStatusHistory, preserving the full audit trail.
- What happens when a manual time entry is submitted with a start/end that overlaps an existing entry for that user?
- How does the system handle a project moved to CANCELLED status while developers have active timers running?
- What if a Super Admin deactivates a user who is currently logged in?

---

## Requirements *(mandatory)*

### Functional Requirements

**Authentication & User Management**

- **FR-001**: System MUST allow registered users to log in with email and password and issue a session that persists across browser tabs.
- **FR-002**: System MUST enforce role-based access control so that each role (Super Admin, Project Lead, Developer) can only access features and data authorised for that role.
- **FR-003**: System MUST allow Super Admin to create, edit, deactivate, and assign roles to user accounts. When a new user invitation email fails to deliver, Super Admin MUST receive an immediate in-app error and be able to trigger a manual resend from the user management screen.
- **FR-004**: System MUST provide a self-service password reset flow via email link, valid for 24 hours.
- **FR-005**: Users MUST be able to update their own profile name and avatar image.
- **FR-006**: System MUST automatically end a session after 8 hours of inactivity and require re-authentication; active sessions (e.g., timer running) should not be invalidated mid-action.

**Project Management**

- **FR-007**: Super Admin MUST be able to create a project with: name, description, price (MYR), budget (MYR), start date, end date, worth (HIGH/MEDIUM/LOW), and optional client name.
- **FR-008**: System MUST display the project worth badge prominently on all project views and list cards.
- **FR-009**: Super Admin MUST be able to assign and change the Project Lead for any project.
- **FR-010**: Super Admin and Project Lead MUST be able to add and remove developers from a project.
- **FR-011**: A project MUST be able to progress through a defined status lifecycle: PLANNING → ACTIVE → ON_HOLD → COMPLETED or CANCELLED.
- **FR-012**: Super Admin MUST be able to upload supporting documents to a project (PDF, Word, Excel, image formats up to 50MB per file).
- **FR-013**: Each project MUST have an overview page showing: timeline, budget burn vs total, team member list, and milestone summary.
- **FR-014**: Projects MUST only be soft-archived — no permanent deletion; all project data must remain queryable.

**Kanban Task Board**

- **FR-015**: Each project MUST have a Kanban board with exactly four fixed columns: Backlog, In Progress, In Review, Done.
- **FR-016**: Users MUST be able to move task cards between columns using drag-and-drop; every column move MUST be recorded with who moved it and when.
- **FR-017**: Tasks MUST support: title, description, assignee, reporter, priority (LOW/MEDIUM/HIGH/CRITICAL), due date, estimated hours, and tags.
- **FR-018**: Users MUST be able to create tasks inline within any Kanban column without opening a separate form.
- **FR-019**: The Kanban board MUST support filtering by assignee, priority, tag, and date range.
- **FR-020**: A task detail modal MUST show all task fields, time logged against the task, and any linked GitHub commits (placeholder for Phase 3).
- **FR-021**: Project Lead MUST be able to toggle between their assigned projects on the Kanban view.
- **FR-022**: Card ordering within each column MUST be preserved and user-adjustable via drag-and-drop.

**Time Logging**

- **FR-023**: Developers MUST be able to start a one-click timer against their current task; elapsed time MUST be visible in the global navigation bar.
- **FR-024**: Each user MUST have at most one active timer at any time; starting a new timer MUST automatically stop and save the previous one.
- **FR-025**: If a timer has been running for more than 8 hours, the system MUST alert the developer.
- **FR-026**: Users MUST be able to submit manual time entries with: date, duration, task, description, and billable/non-billable classification.
- **FR-026a**: Users MUST be able to edit their own time entries within 7 calendar days of the entry date; entries older than 7 days are locked and cannot be modified.
- **FR-026b**: Time entries MUST NOT be permanently deleted; entries may be soft-archived (excluded from summaries) but the record is retained.
- **FR-027**: System MUST prevent overlapping time entries for the same user on the same date.
- **FR-028**: A weekly time summary MUST be available per developer, per project, showing total and billable hours.
- **FR-029**: Super Admin and Project Lead MUST be able to view all time entries on their accessible projects; Developers MUST only see their own entries.

### Key Entities

- **User**: A person with a role in the system (Super Admin, Project Lead, Developer); has a profile including name, email, and avatar.
- **Project**: The central work unit; has financial attributes (price, budget), worth classification, a status lifecycle, and an optional client name.
- **ProjectMember**: The relationship between a User and a Project; tracks when they joined and who added them.
- **Task**: A unit of work within a project on the Kanban board; belongs to one column, has a priority, and can be assigned to a developer.
- **TaskStatusHistory**: An immutable record of every column transition a task makes; captures who moved it and when.
- **TimeEntry**: A discrete block of time logged by a user against a task; classified as billable or non-billable.
- **ActiveTimer**: The single in-progress timer for a user; has a start timestamp and is linked to a task and project.

---

## Visual & UX Expectations *(optional — include for features with UI)*

### Target Audience & Context

- **Primary Users**: Internal software developers, project leads, and the CTO — all technically proficient; no onboarding hand-holding required.
- **Usage Context**: Desktop-first; used during the workday in an office or remote development environment. Developers interact briefly and frequently (start/stop timer, move a card); leads interact for longer project management sessions.
- **Technical Proficiency**: Power users comfortable with dense, information-rich UIs. Fast keyboard-friendly interactions preferred over guided wizard flows.

### Brand & Style Direction

- **Brand Colors**: No existing brand system — design system to be defined in `/speckit.design`. Recommended direction: dark zinc base with a cool blue accent (aligned with developer tooling aesthetic).
- **Style Preference**: Minimal and utilitarian — Appbay Studio internal tool. Function over decoration. Subtle depth through border contrast and surface elevation, not gradients or heavy shadows.
- **Reference Designs**: Linear.app for task management clarity; Vercel dashboard for sidebar structure and dark-mode execution.
- **Existing Design System**: New project — create fresh. shadcn/ui component library with Tailwind CSS as the foundation (Tier 3 internal tool).

### Key UI Requirements

- **Layout Type**: Persistent sidebar navigation + content area. Project view has secondary tab navigation (Kanban, Time, Overview, Documentation). Global top navigation bar shows active timer.
- **Responsive Needs**: Desktop-first; minimum supported width 1280px. Mobile is out of scope for MVP.
- **Dark Mode**: Default and only mode for MVP. Light mode is a Phase 5+ consideration.
- **Accessibility Level**: WCAG AA minimum — keyboard navigation, sufficient contrast ratios, focus indicators.

### Client-Specific Preferences

- Project worth badge (HIGH/MEDIUM/LOW) must be prominently visible on all project cards and headers — this is a business priority signal.
- CTO Dashboard module (Phase 4) will receive elevated visual treatment; Phase 1 modules should use consistent Tier 3 minimal styling.
- No stock photography — use icons and typography only.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can start a timer, work, stop it, and have the time correctly recorded in under 10 seconds of interaction time.
- **SC-002**: A developer can log a manual time entry for a past date in under 60 seconds from opening the time log form.
- **SC-003**: A Project Lead can create a task, assign it to a developer, and have it appear on the Kanban board in under 90 seconds.
- **SC-004**: All three roles (Super Admin, Project Lead, Developer) can complete their primary daily action (create project / manage team / log time) on their first attempt without external guidance.
- **SC-005**: Dragging a Kanban card between columns completes visually within 200ms and the status history record is created within 2 seconds.
- **SC-006**: The platform correctly enforces role-based access — a Developer attempting any Super Admin or Project Lead action is blocked 100% of the time.
- **SC-007**: A Super Admin can create a fully configured project, assign a lead, and add three developers in a single session in under 5 minutes.
- **SC-008**: Time entries show no data integrity issues — no overlapping entries, no timer orphaned without a stop record, no entries attributed to the wrong user.
- **SC-009**: The platform is available during business hours (Monday–Friday, 9AM–6PM MYT); planned maintenance is permitted outside those hours with no uptime SLA required beyond business hours availability.
- **SC-010**: The weekly time summary for a project is accurate to the minute when compared against individual time entries.

---

## Clarifications

### Session 2026-03-31

- Q: What is the expected system availability (uptime) for this internal platform? → A: Business hours availability (Mon–Fri, 9AM–6PM MYT); planned maintenance permitted outside those hours; no formal uptime SLA required.
- Q: How long should inactive user sessions remain valid before requiring re-login? → A: 8 hours of inactivity; active sessions (e.g., running timer) are not interrupted mid-action.
- Q: Can developers edit or delete their own time entries after submission? → A: Editable within 7 calendar days of the entry date; no permanent deletion — entries are soft-archived only.
- Q: When two users move the same Kanban card simultaneously, which update wins? → A: Last write wins; no conflict warning shown to either user; all moves recorded in TaskStatusHistory.
- Q: What happens if email delivery fails during new user invitation or password reset? → A: Super Admin receives an immediate in-app error and can trigger a manual resend from the user management screen.

---

## Assumptions

- Users are invited by Super Admin — no self-registration is available.
- All monetary values are in Malaysian Ringgit (MYR).
- The "worth" badge (HIGH/MEDIUM/LOW) is set by Super Admin and is not automatically computed.
- Supporting documents in Phase 1 are upload-and-view only; no in-browser document editing.
- Tasks are project-scoped; there are no global or cross-project tasks.
- The system will be used exclusively within Appbay Studio — no multi-tenancy or public access.
- A developer's timer continues running server-side even if they close the browser; they can stop it from any session.
- Phase 1 does not include the GitHub integration (Phase 3), performance reviews (Phase 2), COC, or payment milestones — these are placeholder stubs only if needed for data model integrity.
