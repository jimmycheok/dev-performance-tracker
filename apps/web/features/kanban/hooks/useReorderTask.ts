import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import type { Task } from '@/types/task';

interface ReorderTaskParams {
  taskId: string;
  toPosition: number;
}

export function useReorderTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, toPosition }: ReorderTaskParams) =>
      apiClient
        .patch(`/api/v1/tasks/${taskId}/reorder`, { toPosition })
        .then((r) => r.data.data),

    onMutate: async ({ taskId, toPosition }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', projectId] });
      const snapshot = queryClient.getQueryData<Record<string, Task[]>>([
        'tasks',
        projectId,
      ]);

      queryClient.setQueryData<Record<string, Task[]>>(
        ['tasks', projectId],
        (old) => {
          if (!old) return old;
          const next = { ...old };

          for (const status of Object.keys(next)) {
            const fromIndex = next[status].findIndex((t) => t.id === taskId);
            if (fromIndex === -1) continue;

            const column = [...next[status]];
            const [task] = column.splice(fromIndex, 1);
            column.splice(toPosition, 0, task);
            next[status] = column.map((t, i) => ({ ...t, position: i }));
            break;
          }

          return next;
        },
      );

      return { snapshot };
    },

    onError: (_err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(['tasks', projectId], context.snapshot);
      }
    },

    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
  });
}
