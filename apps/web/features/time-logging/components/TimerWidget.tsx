'use client';
import { useEffect } from 'react';
import { PlayCircle, Square } from 'lucide-react';
import { useTimerStore } from '@/store/timer.store';
import { useTimer } from '../hooks/useTimer';
import { cn } from '@/lib/utils';

export function TimerWidget() {
  const { activeTimer, elapsedSeconds, tickElapsed } = useTimerStore();
  const { stopTimer, isStoppingTimer } = useTimer();

  // Tick every second when timer is running
  useEffect(() => {
    if (!activeTimer) return;
    const interval = setInterval(tickElapsed, 1000);
    return () => clearInterval(interval);
  }, [activeTimer, tickElapsed]);

  if (!activeTimer) return null;

  // Format elapsed time as HH:MM:SS
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;
  const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-md">
      <PlayCircle className="h-4 w-4 text-emerald-400 animate-pulse-slow" />
      <div className="flex flex-col">
        <span className="font-mono text-sm text-blue-400 leading-none">{formatted}</span>
        <span className="text-xs text-zinc-400 truncate max-w-[160px] leading-none mt-0.5">
          {activeTimer.task.title}
        </span>
      </div>
      <button
        onClick={() => stopTimer()}
        disabled={isStoppingTimer}
        className={cn(
          'p-1 rounded hover:bg-zinc-800 transition-colors',
          isStoppingTimer ? 'opacity-50 cursor-not-allowed' : 'text-zinc-400 hover:text-red-400',
        )}
        title="Stop timer"
      >
        <Square className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
