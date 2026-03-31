'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Check, ChevronsUpDown } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';

const schema = z
  .object({
    taskId: z.string().min(1, 'Task is required'),
    date: z.string().refine((val) => {
      const d = new Date(val);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      return !isNaN(d.getTime()) && d <= today;
    }, 'Date cannot be in the future'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:MM)'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format (HH:MM)'),
    description: z.string().optional(),
    isBillable: z.boolean().default(true),
  })
  .refine(
    (data) => {
      const start = new Date(`${data.date}T${data.startTime}:00`);
      const end = new Date(`${data.date}T${data.endTime}:00`);
      return end > start;
    },
    { message: 'End time must be after start time', path: ['endTime'] },
  );

type FormData = z.infer<typeof schema>;

interface Task {
  id: string;
  title: string;
}

interface TimeEntryFormProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TimeEntryForm({ projectId, open, onOpenChange }: TimeEntryFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskOpen, setTaskOpen] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      isBillable: true,
    },
  });

  const selectedTaskId = watch('taskId');
  const isBillable = watch('isBillable');

  // Fetch project tasks for the task selector
  const { data: tasksData } = useQuery<{ data: { BACKLOG?: Task[]; IN_PROGRESS?: Task[]; IN_REVIEW?: Task[]; DONE?: Task[] } }>({
    queryKey: ['tasks', projectId],
    queryFn: () =>
      apiClient.get(`/api/v1/projects/${projectId}/tasks`).then((r) => r.data),
    enabled: open,
  });

  // Flatten all tasks from all columns
  const allTasks: Task[] = tasksData
    ? Object.values(tasksData.data).flatMap((col) => col ?? [])
    : [];

  const selectedTask = allTasks.find((t) => t.id === selectedTaskId);

  const mutation = useMutation({
    mutationFn: (data: FormData) => {
      const startTime = new Date(`${data.date}T${data.startTime}:00`);
      const endTime = new Date(`${data.date}T${data.endTime}:00`);
      return apiClient.post('/api/v1/time-entries', {
        taskId: data.taskId,
        date: data.date,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        description: data.description,
        isBillable: data.isBillable,
      });
    },
    onSuccess: () => {
      toast({ title: 'Time entry logged successfully' });
      void queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      reset();
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (message === 'TIME_OVERLAP') {
        toast({
          title: 'Time overlap',
          description: 'This time range overlaps an existing entry.',
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Failed to log time entry', variant: 'destructive' });
      }
    },
  });

  const onSubmit = (data: FormData) => mutation.mutate(data);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-zinc-900 border-zinc-800 text-zinc-100">
        <DialogHeader>
          <DialogTitle>Log Time</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 mt-2">
          {/* Task selector */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-400 uppercase tracking-wider">Task</Label>
            <Popover open={taskOpen} onOpenChange={setTaskOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="justify-between bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700"
                >
                  {selectedTask ? (
                    <span className="truncate">{selectedTask.title}</span>
                  ) : (
                    <span className="text-zinc-500">Select a task...</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-zinc-500" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0 bg-zinc-800 border-zinc-700">
                <Command className="bg-zinc-800">
                  <CommandInput
                    placeholder="Search tasks..."
                    className="text-zinc-100 border-zinc-700"
                  />
                  <CommandEmpty className="py-3 text-center text-sm text-zinc-500">
                    No tasks found.
                  </CommandEmpty>
                  <CommandGroup>
                    {allTasks.map((task) => (
                      <CommandItem
                        key={task.id}
                        value={task.title}
                        onSelect={() => {
                          setValue('taskId', task.id);
                          setTaskOpen(false);
                        }}
                        className="text-zinc-100 hover:bg-zinc-700 cursor-pointer"
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4',
                            selectedTaskId === task.id ? 'opacity-100' : 'opacity-0',
                          )}
                        />
                        <span className="truncate">{task.title}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </Command>
              </PopoverContent>
            </Popover>
            {errors.taskId && (
              <span className="text-xs text-red-400">{errors.taskId.message}</span>
            )}
          </div>

          {/* Date */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-400 uppercase tracking-wider">Date</Label>
            <Input
              type="date"
              max={new Date().toISOString().split('T')[0]}
              {...register('date')}
              className="bg-zinc-800 border-zinc-700 text-zinc-100"
            />
            {errors.date && (
              <span className="text-xs text-red-400">{errors.date.message}</span>
            )}
          </div>

          {/* Time range */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-400 uppercase tracking-wider">
                Start Time
              </Label>
              <Input
                type="time"
                {...register('startTime')}
                className="bg-zinc-800 border-zinc-700 text-zinc-100"
              />
              {errors.startTime && (
                <span className="text-xs text-red-400">{errors.startTime.message}</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-zinc-400 uppercase tracking-wider">End Time</Label>
              <Input
                type="time"
                {...register('endTime')}
                className="bg-zinc-800 border-zinc-700 text-zinc-100"
              />
              {errors.endTime && (
                <span className="text-xs text-red-400">{errors.endTime.message}</span>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-400 uppercase tracking-wider">
              Description (optional)
            </Label>
            <Textarea
              placeholder="What did you work on?"
              {...register('description')}
              className="bg-zinc-800 border-zinc-700 text-zinc-100 resize-none min-h-[80px]"
            />
          </div>

          {/* Billable toggle */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="isBillable"
              checked={isBillable}
              onCheckedChange={(checked) => setValue('isBillable', checked === true)}
              className="border-zinc-600"
            />
            <Label htmlFor="isBillable" className="text-sm text-zinc-300 cursor-pointer">
              Billable
            </Label>
          </div>

          {/* Overlap hint */}
          <p className="text-xs text-zinc-500">
            Note: Overlapping time entries for the same day will be rejected.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {mutation.isPending ? 'Saving...' : 'Log Time'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
