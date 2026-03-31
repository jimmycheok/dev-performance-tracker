'use client';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useState, useCallback } from 'react';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';
import { useTaskMove } from '../hooks/useTaskMove';
import { useReorderTask } from '../hooks/useReorderTask';
import type { Task } from '@/types/task';

interface KanbanBoardProps {
  projectId: string;
  tasks: Record<string, Task[]>;
}

const COLUMNS: { id: Task['status']; label: string }[] = [
  { id: 'BACKLOG', label: 'Backlog' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'DONE', label: 'Done' },
];

export function KanbanBoard({ projectId, tasks }: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const { mutate: moveTask } = useTaskMove(projectId);
  const { mutate: reorderTask } = useReorderTask(projectId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const { active } = event;
      for (const columnTasks of Object.values(tasks)) {
        const task = columnTasks.find((t) => t.id === active.id);
        if (task) {
          setActiveTask(task);
          break;
        }
      }
    },
    [tasks],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveTask(null);
      if (!over) return;

      const activeTaskId = active.id as string;

      // Find active task's current column and index
      let fromStatus: string | null = null;
      let fromIndex = -1;
      for (const [status, columnTasks] of Object.entries(tasks)) {
        const idx = columnTasks.findIndex((t) => t.id === activeTaskId);
        if (idx !== -1) {
          fromStatus = status;
          fromIndex = idx;
          break;
        }
      }

      // Determine target: over could be a column id or a task id
      const overId = over.id as string;
      let toStatus: string | null = null;
      let toIndex = 0;

      // Check if over is a column
      const isColumn = COLUMNS.some((c) => c.id === overId);
      if (isColumn) {
        toStatus = overId;
        toIndex = tasks[toStatus]?.length ?? 0;
      } else {
        // over is a task id — find which column it's in
        for (const [status, columnTasks] of Object.entries(tasks)) {
          const idx = columnTasks.findIndex((t) => t.id === overId);
          if (idx !== -1) {
            toStatus = status;
            toIndex = idx;
            break;
          }
        }
      }

      if (!fromStatus || !toStatus) return;

      if (fromStatus === toStatus) {
        if (fromIndex === toIndex) return;
        reorderTask({ taskId: activeTaskId, toPosition: toIndex });
      } else {
        moveTask({
          taskId: activeTaskId,
          toStatus: toStatus as Task['status'],
          toPosition: toIndex,
        });
      }
    },
    [tasks, moveTask, reorderTask],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 h-full overflow-x-auto pb-4">
        {COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            label={col.label}
            tasks={(tasks[col.id] ?? []) as Task[]}
            projectId={projectId}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? (
          <KanbanCard task={activeTask} projectId={projectId} isDragging />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
