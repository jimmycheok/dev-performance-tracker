# ADR-003: Optimistic Kanban Board with @dnd-kit and TanStack Query

**Status**: Accepted  
**Date**: 2026-03-31  
**Context**: The Kanban board is the primary daily interface for Project Leads and Developers. Drag-and-drop must feel instant, even over slow connections.

## Decision

Use `@dnd-kit` for drag-and-drop interactions and TanStack Query's `onMutate` for optimistic cache updates with rollback on error.

### Architecture

1. `KanbanBoard` wraps a `DndContext` with `closestCorners` collision detection.
2. On `onDragEnd`, the `useTaskMove` hook fires a mutation:
   - `onMutate`: Snapshots the current query cache, then immediately updates task status and position in the `['tasks', projectId]` cache.
   - `onError`: Rolls back the cache to the snapshot.
   - `onSuccess`: Invalidates the tasks query for eventual consistency.
3. Same-column reordering uses `useReorderTask` with the same optimistic pattern.
4. The backend enforces position re-numbering in a Prisma `$transaction` to prevent race conditions.

## Rationale

- **@dnd-kit over react-beautiful-dnd**: @dnd-kit is actively maintained, supports both sortable and cross-container drags, and has a smaller bundle size.
- **Optimistic updates**: Perceived latency drops to zero. The card moves instantly on the client, and the server sync happens in the background.
- **Snapshot-based rollback**: If the server rejects the move (e.g., invalid status transition), the board snaps back to its previous state with an error toast.

## Consequences

- Brief visual inconsistency is possible if two users drag the same card simultaneously (last write wins at the database level).
- Position re-numbering in a transaction prevents gaps or collisions in the ordering.
- Task status history (`TaskStatusHistory`) is always server-authoritative — optimistic moves do not create history records until confirmed.
