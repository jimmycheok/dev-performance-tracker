'use client';
import { useState, useRef, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import apiClient from '@/lib/api-client';
import type { Task } from '@/types/task';
import { cn } from '@/lib/utils';

interface TaskCreateFormProps {
  projectId: string;
  status: Task['status'];
}

interface CreateTaskPayload {
  title: string;
  status: Task['status'];
  priority?: Task['priority'];
}

export function TaskCreateForm({ projectId, status }: TaskCreateFormProps) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM');
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (payload: CreateTaskPayload) =>
      apiClient
        .post(`/api/v1/projects/${projectId}/tasks`, payload)
        .then((r) => r.data.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      setTitle('');
      setPriority('MEDIUM');
      setExpanded(false);
      // Refocus after collapse
      setTimeout(() => inputRef.current?.focus(), 50);
    },
  });

  const handleExpand = useCallback(() => {
    setExpanded(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const handleSubmit = useCallback(() => {
    if (!title.trim()) return;
    createMutation.mutate({ title: title.trim(), status, priority });
  }, [title, status, priority, createMutation]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
      if (e.key === 'Escape') {
        setExpanded(false);
        setTitle('');
      }
    },
    [handleSubmit],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent) => {
      // Collapse only if focus leaves the whole form
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        if (!title.trim()) {
          setExpanded(false);
        }
      }
    },
    [title],
  );

  if (!expanded) {
    return (
      <button
        onClick={handleExpand}
        className="flex items-center gap-1.5 w-full text-xs text-zinc-500 hover:text-zinc-300 transition-colors py-1 px-1 rounded"
      >
        <Plus size={13} />
        Add task
      </button>
    );
  }

  return (
    <div
      className="flex flex-col gap-2"
      onBlur={handleBlur}
    >
      <Input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Task title..."
        className="bg-zinc-700 border-zinc-600 text-sm h-8"
      />
      <div className="flex items-center gap-2">
        {/* Priority quick-select */}
        <Select
          value={priority}
          onValueChange={(v) => setPriority(v as Task['priority'])}
        >
          <SelectTrigger className="bg-zinc-700 border-zinc-600 h-7 text-xs flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-zinc-800 border-zinc-700">
            {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((p) => (
              <SelectItem key={p} value={p} className="text-xs">
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          size="sm"
          className={cn('h-7 text-xs', !title.trim() && 'opacity-50')}
          disabled={!title.trim() || createMutation.isPending}
          onClick={handleSubmit}
        >
          {createMutation.isPending ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            'Add'
          )}
        </Button>

        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs text-zinc-500 hover:text-zinc-300"
          onClick={() => {
            setExpanded(false);
            setTitle('');
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
