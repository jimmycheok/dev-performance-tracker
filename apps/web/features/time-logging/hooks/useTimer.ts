import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import apiClient from '@/lib/api-client';
import { useTimerStore } from '@/store/timer.store';
import { useToast } from '@/hooks/use-toast';

export function useTimer() {
  const { setActiveTimer, clearTimer } = useTimerStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch active timer on mount / window focus
  const { data: activeTimerData } = useQuery({
    queryKey: ['active-timer'],
    queryFn: () =>
      apiClient.get('/api/v1/timers/active').then((r) => r.data.data as ReturnType<typeof useTimerStore.getState>['activeTimer']),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  // Sync server state into Zustand store
  useEffect(() => {
    if (activeTimerData !== undefined) {
      setActiveTimer(activeTimerData);
    }
  }, [activeTimerData, setActiveTimer]);

  const startTimerMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiClient.post('/api/v1/timers/start', { taskId }).then((r) => r.data.data as {
        userId: string;
        taskId: string;
        projectId: string;
        startedAt: string;
        previousTimerStopped: boolean;
        previousTimeEntry: { id: string; taskId: string; durationMinutes: number } | null;
      }),
    onSuccess: (data) => {
      setActiveTimer({
        userId: data.userId,
        taskId: data.taskId,
        projectId: data.projectId,
        startedAt: data.startedAt,
        elapsedMinutes: 0,
        task: { id: data.taskId, title: '' }, // will be refreshed by query
        project: { id: data.projectId, name: '' },
      });
      void queryClient.invalidateQueries({ queryKey: ['active-timer'] });
      if (data.previousTimerStopped) {
        toast({
          title: 'Previous timer stopped',
          description: `Logged ${data.previousTimeEntry?.durationMinutes ?? 0} minutes`,
        });
      }
    },
    onError: () => {
      toast({ title: 'Failed to start timer', variant: 'destructive' });
    },
  });

  const stopTimerMutation = useMutation({
    mutationFn: (options?: { description?: string; isBillable?: boolean }) =>
      apiClient.post('/api/v1/timers/stop', options ?? {}).then((r) => r.data.data as {
        timeEntry: { durationMinutes: number };
      }),
    onSuccess: (data) => {
      clearTimer();
      void queryClient.invalidateQueries({ queryKey: ['active-timer'] });
      void queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      toast({
        title: 'Timer stopped',
        description: `Logged ${data.timeEntry.durationMinutes} minutes`,
      });
    },
    onError: () => {
      toast({ title: 'Failed to stop timer', variant: 'destructive' });
    },
  });

  return {
    startTimer: startTimerMutation.mutate,
    stopTimer: stopTimerMutation.mutate,
    isStartingTimer: startTimerMutation.isPending,
    isStoppingTimer: stopTimerMutation.isPending,
  };
}
