'use client';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, useCallback } from 'react';
import { GripVertical, Play } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { TaskModal } from '../../tasks/components/TaskModal';
import type { Task } from '@/types/task';
import { cn } from '@/lib/utils';
import { useTimer } from '@/features/time-logging/hooks/useTimer';
import { useTimerStore } from '@/store/timer.store';

// Priority badge colors per design-system.md
const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: 'bg-red-400/10 text-red-400 border-red-400/20',
  HIGH: 'bg-orange-400/10 text-orange-400 border-orange-400/20',
  MEDIUM: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  LOW: 'bg-zinc-400/10 text-zinc-400 border-zinc-400/20',
};

interface KanbanCardProps {
  task: Task;
  projectId: string;
  isDragging?: boolean;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function isOverdue(dueDate?: string): boolean {
  if (!dueDate) return false;
  return new Date(dueDate) < new Date();
}

function formatDueDate(dueDate: string): string {
  return new Date(dueDate).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
  });
}

export function KanbanCard({
  task,
  projectId,
  isDragging = false,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSorting,
  } = useSortable({ id: task.id });

  const [modalOpen, setModalOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const { startTimer, isStartingTimer } = useTimer();
  const activeTimer = useTimerStore((state) => state.activeTimer);
  const isTimerActive = activeTimer?.taskId === task.id;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSorting ? 0.4 : 1,
  };

  const handleCardClick = useCallback(
    (e: React.MouseEvent) => {
      // Don't open modal if clicking the drag handle or timer button
      if ((e.target as HTMLElement).closest('[data-no-modal]')) return;
      setModalOpen(true);
    },
    [],
  );

  const overdue = isOverdue(task.dueDate) && task.status !== 'DONE';

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          'bg-zinc-800 border border-zinc-700 rounded-md p-3 cursor-pointer select-none',
          'hover:border-zinc-600 transition-colors',
          isDragging && 'shadow-2xl ring-2 ring-blue-500/50',
        )}
        onClick={handleCardClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className="flex items-start gap-2">
          {/* Drag handle — visible on hover */}
          <div
            data-no-modal
            {...attributes}
            {...listeners}
            className={cn(
              'mt-0.5 shrink-0 cursor-grab active:cursor-grabbing text-zinc-600 hover:text-zinc-400 transition-opacity',
              isHovered ? 'opacity-100' : 'opacity-0',
            )}
          >
            <GripVertical size={16} />
          </div>

          <div className="flex-1 min-w-0">
            {/* Title */}
            <p className="text-sm text-zinc-100 leading-snug line-clamp-2">
              {task.title}
            </p>

            {/* Metadata row */}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {/* Priority badge */}
              <Badge
                variant="outline"
                className={cn('text-xs px-1.5 py-0', PRIORITY_STYLES[task.priority])}
              >
                {task.priority}
              </Badge>

              {/* Due date chip */}
              {task.dueDate && (
                <span
                  className={cn(
                    'text-xs',
                    overdue ? 'text-red-400' : 'text-zinc-500',
                  )}
                >
                  {formatDueDate(task.dueDate)}
                  {overdue && ' (overdue)'}
                </span>
              )}
            </div>

            {/* Footer row: assignee + timer */}
            <div className="flex items-center justify-between mt-2">
              {task.assignee ? (
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[9px] bg-zinc-700 text-zinc-300">
                    {getInitials(task.assignee.name)}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <div />
              )}

              {/* Start Timer button */}
              <button
                data-no-modal
                className={cn(
                  'flex items-center gap-1 text-xs transition-colors',
                  isTimerActive
                    ? 'text-emerald-400 ring-1 ring-emerald-400/50 rounded px-1'
                    : 'text-zinc-500 hover:text-emerald-400',
                  isStartingTimer && 'opacity-50 cursor-not-allowed',
                )}
                title={isTimerActive ? 'Timer running' : 'Start Timer'}
                disabled={isStartingTimer}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isTimerActive) {
                    startTimer(task.id);
                  }
                }}
              >
                <Play size={12} fill={isTimerActive ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {modalOpen && (
        <TaskModal
          taskId={task.id}
          projectId={projectId}
          open={modalOpen}
          onOpenChange={setModalOpen}
        />
      )}
    </>
  );
}
