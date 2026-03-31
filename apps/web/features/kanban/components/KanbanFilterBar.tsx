'use client';
import { useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Task } from '@/types/task';

const PRIORITIES: Task['priority'][] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: 'bg-red-400/10 text-red-400 border-red-400/20 hover:bg-red-400/20',
  HIGH: 'bg-orange-400/10 text-orange-400 border-orange-400/20 hover:bg-orange-400/20',
  MEDIUM: 'bg-amber-400/10 text-amber-400 border-amber-400/20 hover:bg-amber-400/20',
  LOW: 'bg-zinc-400/10 text-zinc-400 border-zinc-400/20 hover:bg-zinc-400/20',
};

interface KanbanFilterBarProps {
  projectId: string;
}

export function KanbanFilterBar({ projectId: _projectId }: KanbanFilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activePriorities = searchParams.getAll('priority') as Task['priority'][];
  const assigneeId = searchParams.get('assigneeId') ?? '';
  const tagInput = searchParams.get('tags') ?? '';

  const hasFilters =
    activePriorities.length > 0 || !!assigneeId || !!tagInput;

  const updateParams = useCallback(
    (updates: Record<string, string | string[] | null>) => {
      const params = new URLSearchParams(searchParams.toString());

      for (const [key, value] of Object.entries(updates)) {
        params.delete(key);
        if (value === null) continue;
        if (Array.isArray(value)) {
          value.forEach((v) => params.append(key, v));
        } else if (value) {
          params.set(key, value);
        }
      }

      router.replace(`?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const togglePriority = useCallback(
    (priority: Task['priority']) => {
      const next = activePriorities.includes(priority)
        ? activePriorities.filter((p) => p !== priority)
        : [...activePriorities, priority];
      updateParams({ priority: next });
    },
    [activePriorities, updateParams],
  );

  const clearFilters = useCallback(() => {
    router.replace('?', { scroll: false });
  }, [router]);

  return (
    <div className="flex items-center gap-3 flex-wrap">
      {/* Priority filters */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-zinc-500 mr-1">Priority:</span>
        {PRIORITIES.map((p) => (
          <button
            key={p}
            onClick={() => togglePriority(p)}
            className="focus:outline-none"
          >
            <Badge
              variant="outline"
              className={`text-xs cursor-pointer transition-colors ${PRIORITY_STYLES[p]} ${
                activePriorities.includes(p)
                  ? 'ring-1 ring-current'
                  : 'opacity-60 hover:opacity-100'
              }`}
            >
              {p}
            </Badge>
          </button>
        ))}
      </div>

      {/* Tag filter */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-zinc-500">Tag:</span>
        <input
          value={tagInput}
          onChange={(e) => updateParams({ tags: e.target.value || null })}
          placeholder="Filter by tag..."
          className="bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500 w-32"
        />
      </div>

      {/* Clear filters */}
      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          className="h-6 text-xs text-zinc-400 hover:text-zinc-200 gap-1"
        >
          <X size={12} />
          Clear filters
        </Button>
      )}
    </div>
  );
}
