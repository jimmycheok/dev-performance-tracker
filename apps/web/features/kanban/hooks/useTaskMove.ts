import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import type { Task } from '@/types/task';

interface MoveTaskParams {
  taskId: string;
  toStatus: Task['status'];
  toPosition: number;
}

export function useTaskMove(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, toStatus, toPosition }: MoveTaskParams) =>
      apiClient
        .patch(`/api/v1/tasks/${taskId}/move`, { toStatus, toPosition })
        .then((r) => r.data.data),

    onMutate: async ({ taskId, toStatus, toPosition }) => {
      // Cancel any in-flight refetches
      await queryClient.cancelQueries({ queryKey: ['tasks', projectId] });

      // Snapshot current state
      const snapshot = queryClient.getQueryData<Record<string, Task[]>>([
        'tasks',
        projectId,
      ]);

      // Optimistically update
      queryClient.setQueryData<Record<string, Task[]>>(
        ['tasks', projectId],
        (old) => {
          if (!old) return old;
          const next = { ...old };

          // Remove task from its current column
          let movingTask: Task | undefined;
          for (const status of Object.keys(next)) {
            const idx = next[status].findIndex((t) => t.id === taskId);
            if (idx !== -1) {
              [movingTask] = next[status].splice(idx, 1);
              next[status] = [...next[status]];
              break;
            }
          }

          if (!movingTask) return old;

          // Insert into target column at toPosition
          const targetColumn = [...(next[toStatus] ?? [])];
          const updatedTask = { ...movingTask, status: toStatus, position: toPosition };
          targetColumn.splice(toPosition, 0, updatedTask);
          // Re-number positions
          next[toStatus] = targetColumn.map((t, i) => ({ ...t, position: i }));

          return next;
        },
      );

      return { snapshot };
    },

    onError: (_err, _vars, context) => {
      // Rollback
      if (context?.snapshot) {
        queryClient.setQueryData(['tasks', projectId], context.snapshot);
      }
    },

    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
  });
}
