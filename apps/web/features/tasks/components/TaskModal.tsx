'use client';
import { useState, useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Play } from 'lucide-react';
import apiClient from '@/lib/api-client';
import type { Task, TaskDetail } from '@/types/task';
import { cn } from '@/lib/utils';
import { useTimer } from '@/features/time-logging/hooks/useTimer';
import { useTimerStore } from '@/store/timer.store';

// Priority badge styles per design-system.md
const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: 'bg-red-400/10 text-red-400 border-red-400/20',
  HIGH: 'bg-orange-400/10 text-orange-400 border-orange-400/20',
  MEDIUM: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  LOW: 'bg-zinc-400/10 text-zinc-400 border-zinc-400/20',
};

const STATUS_LABELS: Record<string, string> = {
  BACKLOG: 'Backlog',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
};

interface TaskModalProps {
  taskId: string;
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TaskModal({
  taskId,
  projectId,
  open,
  onOpenChange,
}: TaskModalProps) {
  const queryClient = useQueryClient();
  const { startTimer, isStartingTimer } = useTimer();
  const activeTimer = useTimerStore((state) => state.activeTimer);
  const isTimerActive = activeTimer?.taskId === taskId;

  const { data: task, isLoading } = useQuery<TaskDetail>({
    queryKey: ['task', taskId],
    queryFn: () =>
      apiClient
        .get(`/api/v1/tasks/${taskId}`)
        .then((r) => r.data.data as TaskDetail),
    enabled: open,
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Task>) =>
      apiClient.patch(`/api/v1/tasks/${taskId}`, patch).then((r) => r.data.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
  });

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  const handleTitleClick = useCallback(() => {
    if (!task) return;
    setTitleDraft(task.title);
    setEditingTitle(true);
    setTimeout(() => titleRef.current?.select(), 0);
  }, [task]);

  const handleTitleBlur = useCallback(() => {
    setEditingTitle(false);
    if (task && titleDraft.trim() && titleDraft.trim() !== task.title) {
      updateMutation.mutate({ title: titleDraft.trim() });
    }
  }, [task, titleDraft, updateMutation]);

  const handleDescriptionBlur = useCallback(
    (e: React.FocusEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      if (task && newValue !== (task.description ?? '')) {
        updateMutation.mutate({ description: newValue });
      }
    },
    [task, updateMutation],
  );

  const handlePriorityChange = useCallback(
    (value: string) => {
      updateMutation.mutate({ priority: value as Task['priority'] });
    },
    [updateMutation],
  );

  const isOverdue =
    task?.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'DONE';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-zinc-900 border-zinc-800 text-zinc-100 p-0">
        {isLoading || !task ? (
          <div className="p-8 text-zinc-500 text-sm">Loading...</div>
        ) : (
          <div className="grid lg:grid-cols-2 divide-x divide-zinc-800">
            {/* Left column: title, description, metadata */}
            <div className="p-6 flex flex-col gap-5">
              <DialogHeader>
                {editingTitle ? (
                  <Input
                    ref={titleRef}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={handleTitleBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') titleRef.current?.blur();
                      if (e.key === 'Escape') {
                        setEditingTitle(false);
                      }
                    }}
                    className="text-lg font-semibold bg-zinc-800 border-zinc-700"
                  />
                ) : (
                  <DialogTitle
                    className="text-lg font-semibold cursor-pointer hover:text-blue-400 transition-colors"
                    onClick={handleTitleClick}
                  >
                    {task.title}
                  </DialogTitle>
                )}
              </DialogHeader>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Description
                </label>
                <Textarea
                  defaultValue={task.description ?? ''}
                  onBlur={handleDescriptionBlur}
                  placeholder="Add a description..."
                  className="bg-zinc-800 border-zinc-700 resize-none min-h-[100px] text-sm"
                />
              </div>

              {/* Priority */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Priority
                </label>
                <Select
                  defaultValue={task.priority}
                  onValueChange={handlePriorityChange}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((p) => (
                      <SelectItem key={p} value={p}>
                        <Badge
                          variant="outline"
                          className={cn('text-xs', PRIORITY_STYLES[p])}
                        >
                          {p}
                        </Badge>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Assignee */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Assignee
                </label>
                <span className="text-sm text-zinc-300">
                  {task.assignee?.name ?? 'Unassigned'}
                </span>
              </div>

              {/* Due date */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Due Date
                </label>
                <span
                  className={cn(
                    'text-sm',
                    isOverdue ? 'text-red-400' : 'text-zinc-300',
                  )}
                >
                  {task.dueDate ? formatDate(task.dueDate) : '—'}
                </span>
              </div>

              {/* Tags */}
              {task.tags.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">
                    Tags
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {task.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="text-xs bg-zinc-800 text-zinc-300 border-zinc-700"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Estimated hours */}
              {task.estimatedHours && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">
                    Estimated Hours
                  </label>
                  <span className="text-sm font-mono text-zinc-300">
                    {task.estimatedHours}h
                  </span>
                </div>
              )}
            </div>

            {/* Right column: status history + time logged */}
            <div className="p-6 flex flex-col gap-5">
              {/* Start Timer button */}
              <Button
                onClick={() => { if (!isTimerActive) startTimer(taskId); }}
                disabled={isStartingTimer}
                className={cn(
                  'gap-2 w-full',
                  isTimerActive
                    ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/30 cursor-default'
                    : 'bg-blue-600 hover:bg-blue-700 text-white',
                )}
              >
                <Play
                  className="h-4 w-4"
                  fill={isTimerActive ? 'currentColor' : 'none'}
                />
                {isTimerActive ? 'Timer Running' : isStartingTimer ? 'Starting...' : 'Start Timer'}
              </Button>

              {/* Time logged */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Total Time Logged
                </label>
                <span className="font-mono text-blue-400 text-xl">
                  {task.totalTimeLoggedMinutes !== undefined
                    ? `${Math.floor(task.totalTimeLoggedMinutes / 60)}h ${task.totalTimeLoggedMinutes % 60}m`
                    : '0h 0m'}
                </span>
              </div>

              {/* Status history timeline */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-zinc-500 uppercase tracking-wider">
                  Status History
                </label>
                {task.statusHistory && task.statusHistory.length > 0 ? (
                  <ol className="flex flex-col gap-2">
                    {task.statusHistory.map((entry, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <div className="flex items-center gap-1 text-zinc-400">
                          <span className="text-zinc-300">
                            {STATUS_LABELS[entry.fromStatus] ?? entry.fromStatus}
                          </span>
                          <span className="text-zinc-600">→</span>
                          <span className="text-zinc-300">
                            {STATUS_LABELS[entry.toStatus] ?? entry.toStatus}
                          </span>
                        </div>
                        <div className="ml-auto flex flex-col items-end text-xs text-zinc-500">
                          <span>{entry.movedBy.name}</span>
                          <span>{formatDate(entry.movedAt)}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <span className="text-sm text-zinc-600">No history yet.</span>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
