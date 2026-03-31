'use client';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { KanbanCard } from './KanbanCard';
import { TaskCreateForm } from '../../tasks/components/TaskCreateForm';
import type { Task } from '@/types/task';

// Column accent colors per design-system.md:
// BACKLOG: zinc-500
// IN_PROGRESS: blue-500
// IN_REVIEW: amber-400
// DONE: emerald-400
const COLUMN_COLORS: Record<string, string> = {
  BACKLOG: 'bg-zinc-500',
  IN_PROGRESS: 'bg-blue-500',
  IN_REVIEW: 'bg-amber-400',
  DONE: 'bg-emerald-400',
};

interface KanbanColumnProps {
  id: string;
  label: string;
  tasks: Task[];
  projectId: string;
}

export function KanbanColumn({ id, label, tasks, projectId }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      className={`flex flex-col w-[280px] shrink-0 bg-zinc-900 rounded-lg border ${
        isOver ? 'border-blue-500' : 'border-zinc-800'
      }`}
    >
      {/* Column header with accent bar */}
      <div className="p-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${COLUMN_COLORS[id]}`} />
          <span className="text-sm font-medium text-zinc-100">{label}</span>
          <span className="ml-auto text-xs text-zinc-500 bg-zinc-800 rounded px-1.5 py-0.5">
            {tasks.length}
          </span>
        </div>
      </div>

      {/* Task list */}
      <div ref={setNodeRef} className="flex flex-col gap-2 p-2 flex-1 min-h-[200px]">
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map((task) => (
            <KanbanCard key={task.id} task={task} projectId={projectId} />
          ))}
        </SortableContext>
      </div>

      {/* Inline create */}
      <div className="p-2 border-t border-zinc-800">
        <TaskCreateForm projectId={projectId} status={id as Task['status']} />
      </div>
    </div>
  );
}
