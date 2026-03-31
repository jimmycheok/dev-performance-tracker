import { create } from 'zustand';

interface ActiveTimer {
  userId: string;
  taskId: string;
  projectId: string;
  startedAt: string; // ISO string
  elapsedMinutes: number;
  task: { id: string; title: string };
  project: { id: string; name: string };
}

interface TimerStore {
  activeTimer: ActiveTimer | null;
  setActiveTimer: (timer: ActiveTimer | null) => void;
  clearTimer: () => void;
  // Client-side elapsed time (seconds since startedAt)
  elapsedSeconds: number;
  tickElapsed: () => void;
}

export const useTimerStore = create<TimerStore>((set) => ({
  activeTimer: null,
  elapsedSeconds: 0,
  setActiveTimer: (timer) => {
    if (timer) {
      const elapsed = Math.floor((Date.now() - new Date(timer.startedAt).getTime()) / 1000);
      set({ activeTimer: timer, elapsedSeconds: elapsed });
    } else {
      set({ activeTimer: null, elapsedSeconds: 0 });
    }
  },
  clearTimer: () => set({ activeTimer: null, elapsedSeconds: 0 }),
  tickElapsed: () => set((state) => ({ elapsedSeconds: state.elapsedSeconds + 1 })),
}));
