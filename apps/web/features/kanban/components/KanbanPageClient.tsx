'use client';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { KanbanBoard } from './KanbanBoard';
import apiClient from '@/lib/api-client';
import type { Task } from '@/types/task';

interface KanbanPageClientProps {
  projectId: string;
}

export function KanbanPageClient({ projectId }: KanbanPageClientProps) {
  const searchParams = useSearchParams();

  // Build query string from filter search params
  const priorities = searchParams.getAll('priority');
  const assigneeId = searchParams.get('assigneeId') ?? undefined;
  const tags = searchParams.get('tags') ?? undefined;

  const params = new URLSearchParams();
  if (assigneeId) params.set('assigneeId', assigneeId);
  if (tags) params.set('tags', tags);
  priorities.forEach((p) => params.append('priority', p));

  const queryString = params.toString();

  const { data: tasks, isLoading, isError } = useQuery<Record<string, Task[]>>({
    queryKey: ['tasks', projectId, queryString],
    queryFn: () =>
      apiClient
        .get(
          `/api/v1/projects/${projectId}/tasks${queryString ? `?${queryString}` : ''}`,
        )
        .then((r) => r.data.data as Record<string, Task[]>),
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <div className="flex gap-4 h-full">
        {(['BACKLOG', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const).map((col) => (
          <div
            key={col}
            className="w-[280px] shrink-0 bg-zinc-900 rounded-lg border border-zinc-800 animate-pulse h-48"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-red-400 text-sm py-4">
        Failed to load tasks. Please try again.
      </div>
    );
  }

  const boardTasks = tasks ?? { BACKLOG: [], IN_PROGRESS: [], IN_REVIEW: [], DONE: [] };

  return <KanbanBoard projectId={projectId} tasks={boardTasks} />;
}
