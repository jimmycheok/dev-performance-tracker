'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import apiClient from '@/lib/api-client';
import { useCurrentUser } from '@/hooks/use-current-user';
import { WeeklyTimeSummaryPanel } from '@/features/time-logging/components/WeeklyTimeSummaryPanel';
import { TimeEntryForm } from '@/features/time-logging/components/TimeEntryForm';
import { cn } from '@/lib/utils';

interface TimeEntry {
  id: string;
  taskId: string;
  projectId: string;
  userId: string;
  description: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isManual: boolean;
  isBillable: boolean;
  date: string;
  isLocked: boolean;
  task: { id: string; title: string };
  project: { id: string; name: string };
  user?: { id: string; name: string; avatarUrl: string | null };
}

interface PageProps {
  params: { id: string };
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export default function TimeEntriesPage({ params }: PageProps) {
  const projectId = params.id;
  const { user: currentUser } = useCurrentUser();
  const isLeadOrAdmin =
    currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'PROJECT_LEAD';

  const [logTimeOpen, setLogTimeOpen] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterBillable, setFilterBillable] = useState<boolean | undefined>(undefined);
  const [filterUserId, setFilterUserId] = useState('');
  const [page, setPage] = useState(1);
  const limit = 50;

  const { data, isLoading } = useQuery<{
    data: TimeEntry[];
    pagination: { page: number; limit: number; total: number };
  }>({
    queryKey: [
      'time-entries',
      projectId,
      filterDateFrom,
      filterDateTo,
      filterBillable,
      filterUserId,
      page,
    ],
    queryFn: () => {
      const qParams: Record<string, string> = { page: String(page), limit: String(limit) };
      if (filterDateFrom) qParams['dateFrom'] = filterDateFrom;
      if (filterDateTo) qParams['dateTo'] = filterDateTo;
      if (filterBillable !== undefined) qParams['isBillable'] = String(filterBillable);
      if (filterUserId && isLeadOrAdmin) qParams['userId'] = filterUserId;
      return apiClient
        .get(`/api/v1/projects/${projectId}/time-entries`, { params: qParams })
        .then((r) => r.data);
    },
  });

  const entries = data?.data ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Weekly Summary Panel */}
      <WeeklyTimeSummaryPanel projectId={projectId} />

      {/* Controls */}
      <div className="flex items-end gap-4 flex-wrap">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">From</Label>
          <Input
            type="date"
            value={filterDateFrom}
            onChange={(e) => { setFilterDateFrom(e.target.value); setPage(1); }}
            className="bg-zinc-800 border-zinc-700 text-zinc-100 w-40"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-zinc-500">To</Label>
          <Input
            type="date"
            value={filterDateTo}
            onChange={(e) => { setFilterDateTo(e.target.value); setPage(1); }}
            className="bg-zinc-800 border-zinc-700 text-zinc-100 w-40"
          />
        </div>
        <div className="flex items-center gap-3 pb-0.5">
          <div className="flex items-center gap-2">
            <Checkbox
              id="billable-only"
              checked={filterBillable === true}
              onCheckedChange={(checked) => {
                setFilterBillable(checked === true ? true : undefined);
                setPage(1);
              }}
              className="border-zinc-600"
            />
            <Label htmlFor="billable-only" className="text-sm text-zinc-300 cursor-pointer">
              Billable only
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="nonbillable-only"
              checked={filterBillable === false}
              onCheckedChange={(checked) => {
                setFilterBillable(checked === true ? false : undefined);
                setPage(1);
              }}
              className="border-zinc-600"
            />
            <Label htmlFor="nonbillable-only" className="text-sm text-zinc-300 cursor-pointer">
              Non-billable only
            </Label>
          </div>
        </div>

        {isLeadOrAdmin && (
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-zinc-500">Developer ID</Label>
            <Input
              placeholder="Filter by user..."
              value={filterUserId}
              onChange={(e) => { setFilterUserId(e.target.value); setPage(1); }}
              className="bg-zinc-800 border-zinc-700 text-zinc-100 w-48"
            />
          </div>
        )}

        <div className="ml-auto">
          <Button
            onClick={() => setLogTimeOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
          >
            <Plus className="h-4 w-4" />
            Log Time
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border border-zinc-800 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/50">
              <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                Date
              </th>
              <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                Task
              </th>
              {isLeadOrAdmin && (
                <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                  Developer
                </th>
              )}
              <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                Duration
              </th>
              <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                Billable
              </th>
              <th className="text-left px-4 py-3 text-xs text-zinc-400 uppercase tracking-wider font-medium">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td
                  colSpan={isLeadOrAdmin ? 6 : 5}
                  className="text-center text-zinc-500 py-8 px-4"
                >
                  Loading...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td
                  colSpan={isLeadOrAdmin ? 6 : 5}
                  className="text-center text-zinc-500 py-8 px-4"
                >
                  No time entries found.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr
                  key={entry.id}
                  className={cn(
                    'border-b border-zinc-800/50 last:border-0',
                    entry.isLocked
                      ? 'opacity-60 hover:bg-zinc-900/30'
                      : 'hover:bg-zinc-800/30',
                  )}
                >
                  <td className="px-4 py-3 text-zinc-300">{formatDate(entry.date)}</td>
                  <td className="px-4 py-3 text-zinc-200 max-w-[200px]">
                    <span className="truncate block">{entry.task.title}</span>
                    {entry.description && (
                      <span className="text-xs text-zinc-500 truncate block">
                        {entry.description}
                      </span>
                    )}
                  </td>
                  {isLeadOrAdmin && (
                    <td className="px-4 py-3 text-zinc-300">{entry.user?.name ?? '—'}</td>
                  )}
                  <td className="px-4 py-3">
                    <span className="font-mono text-blue-400">
                      {formatDuration(entry.durationMinutes)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {entry.isBillable ? (
                      <Badge className="bg-emerald-400/10 text-emerald-400 border-emerald-400/20 text-xs">
                        Billable
                      </Badge>
                    ) : (
                      <Badge className="bg-zinc-400/10 text-zinc-400 border-zinc-400/20 text-xs">
                        Non-billable
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {entry.isLocked ? (
                      <div className="flex items-center gap-1 text-zinc-600" title="Locked (older than 7 days)">
                        <Lock className="h-3.5 w-3.5" />
                        <span className="text-xs">Locked</span>
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-500">Editable</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-zinc-400">
          <span>
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <TimeEntryForm
        projectId={projectId}
        open={logTimeOpen}
        onOpenChange={setLogTimeOpen}
      />
    </div>
  );
}
