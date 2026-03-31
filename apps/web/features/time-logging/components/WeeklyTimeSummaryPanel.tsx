'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import apiClient from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface MemberSummary {
  user: { id: string; name: string; avatarUrl: string | null };
  totalMinutes: number;
  billableMinutes: number;
  nonBillableMinutes: number;
  totalHours: string;
  byDay: Record<string, number>;
}

interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  members: MemberSummary[];
  projectTotal: {
    totalMinutes: number;
    billableMinutes: number;
    totalHours: string;
  };
}

interface WeeklyTimeSummaryPanelProps {
  projectId: string;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatWeekLabel(weekStart: string, weekEnd: string): string {
  const start = new Date(weekStart + 'T00:00:00');
  const end = new Date(weekEnd + 'T00:00:00');
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${start.toLocaleDateString('en-MY', opts)} – ${end.toLocaleDateString('en-MY', { ...opts, year: 'numeric' })}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const MAX_MINUTES_PER_DAY = 8 * 60; // 480 minutes = 8 hours

export function WeeklyTimeSummaryPanel({ projectId }: WeeklyTimeSummaryPanelProps) {
  const [weekOf, setWeekOf] = useState<string>(new Date().toISOString().split('T')[0]);
  const [collapsed, setCollapsed] = useState(false);

  const { data, isLoading } = useQuery<{ data: WeeklySummary }>({
    queryKey: ['time-summary', projectId, weekOf],
    queryFn: () =>
      apiClient
        .get(`/api/v1/projects/${projectId}/time-summary`, { params: { weekOf } })
        .then((r) => r.data),
  });

  const summary = data?.data;

  const goToPrevWeek = () => setWeekOf((w) => addDays(w, -7));
  const goToNextWeek = () => setWeekOf((w) => addDays(w, 7));

  const days = summary
    ? Object.keys(summary.members[0]?.byDay ?? {}).sort()
    : [];

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-zinc-100">Weekly Summary</h2>
          {summary && (
            <span className="text-xs text-zinc-500">
              {formatWeekLabel(summary.weekStart, summary.weekEnd)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={goToPrevWeek}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
            title="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={goToNextWeek}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
            title="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors ml-1"
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4">
          {isLoading && (
            <p className="text-zinc-500 text-sm">Loading summary...</p>
          )}

          {!isLoading && summary && summary.members.length === 0 && (
            <p className="text-zinc-500 text-sm">No time entries this week.</p>
          )}

          {!isLoading && summary && summary.members.length > 0 && (
            <>
              {/* Day headers */}
              <div className="flex items-center mb-3">
                <div className="w-48 shrink-0" />
                <div className="flex-1 grid grid-cols-7 gap-1">
                  {days.map((day) => {
                    const d = new Date(day + 'T00:00:00');
                    return (
                      <div key={day} className="text-center">
                        <div className="text-[10px] text-zinc-500 uppercase">
                          {d.toLocaleDateString('en-MY', { weekday: 'short' })}
                        </div>
                        <div className="text-[10px] text-zinc-600">
                          {d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="w-32 shrink-0 text-right">
                  <span className="text-[10px] text-zinc-500 uppercase">Total</span>
                </div>
              </div>

              {/* Member rows */}
              {summary.members.map((member) => (
                <div key={member.user.id} className="flex items-center py-2 border-t border-zinc-800/50">
                  {/* Avatar + name */}
                  <div className="w-48 shrink-0 flex items-center gap-2">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="text-[10px] bg-zinc-700 text-zinc-300">
                        {getInitials(member.user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm text-zinc-200 truncate">{member.user.name}</span>
                  </div>

                  {/* Day bars */}
                  <div className="flex-1 grid grid-cols-7 gap-1">
                    {days.map((day) => {
                      const minutes = member.byDay[day] ?? 0;
                      const heightPercent = Math.min(100, (minutes / MAX_MINUTES_PER_DAY) * 100);
                      const hours = (minutes / 60).toFixed(1);
                      return (
                        <div
                          key={day}
                          className="flex flex-col items-center justify-end h-10 gap-0.5"
                          title={`${hours}h`}
                        >
                          <div className="w-full flex items-end justify-center h-8">
                            {minutes > 0 && (
                              <div
                                className={cn(
                                  'w-4 rounded-sm',
                                  minutes >= MAX_MINUTES_PER_DAY
                                    ? 'bg-amber-400'
                                    : 'bg-blue-500',
                                )}
                                style={{ height: `${Math.max(4, heightPercent * 0.85)}%` }}
                              />
                            )}
                          </div>
                          <span className="text-[9px] text-zinc-600">
                            {minutes > 0 ? `${hours}h` : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Totals */}
                  <div className="w-32 shrink-0 text-right">
                    <div className="font-mono text-base text-zinc-100">
                      {member.totalHours}h
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {(member.billableMinutes / 60).toFixed(1)}h billable /{' '}
                      {(member.nonBillableMinutes / 60).toFixed(1)}h non-billable
                    </div>
                  </div>
                </div>
              ))}

              {/* Project total */}
              <div className="flex items-center pt-3 mt-1 border-t border-zinc-700">
                <div className="w-48 shrink-0">
                  <span className="text-xs text-zinc-400 font-semibold">Project Total</span>
                </div>
                <div className="flex-1" />
                <div className="w-32 shrink-0 text-right">
                  <div className="font-mono text-base text-blue-400">
                    {summary.projectTotal.totalHours}h
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {(summary.projectTotal.billableMinutes / 60).toFixed(1)}h billable
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
