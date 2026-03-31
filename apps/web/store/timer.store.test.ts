import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useTimerStore } from './timer.store';

describe('useTimerStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-31T12:00:00.000Z'));
    useTimerStore.setState({ activeTimer: null, elapsedSeconds: 0 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const makeTimer = (overrides?: Record<string, unknown>) => ({
    userId: 'u1',
    taskId: 't1',
    projectId: 'p1',
    startedAt: '2026-03-31T11:30:00.000Z',
    elapsedMinutes: 30,
    task: { id: 't1', title: 'Build feature' },
    project: { id: 'p1', name: 'DPT' },
    ...overrides,
  });

  it('starts with no active timer and 0 elapsed seconds', () => {
    const state = useTimerStore.getState();
    expect(state.activeTimer).toBeNull();
    expect(state.elapsedSeconds).toBe(0);
  });

  it('setActiveTimer computes elapsed seconds from startedAt', () => {
    const timer = makeTimer({ startedAt: '2026-03-31T11:30:00.000Z' });
    useTimerStore.getState().setActiveTimer(timer);

    const state = useTimerStore.getState();
    expect(state.activeTimer).toEqual(timer);
    expect(state.elapsedSeconds).toBe(1800); // 30 minutes = 1800 seconds
  });

  it('setActiveTimer(null) clears timer and resets elapsed', () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.getState().setActiveTimer(null);

    expect(useTimerStore.getState().activeTimer).toBeNull();
    expect(useTimerStore.getState().elapsedSeconds).toBe(0);
  });

  it('clearTimer resets everything', () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.getState().clearTimer();

    expect(useTimerStore.getState().activeTimer).toBeNull();
    expect(useTimerStore.getState().elapsedSeconds).toBe(0);
  });

  it('tickElapsed increments elapsed seconds by 1', () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    const before = useTimerStore.getState().elapsedSeconds;

    useTimerStore.getState().tickElapsed();

    expect(useTimerStore.getState().elapsedSeconds).toBe(before + 1);
  });

  it('multiple ticks accumulate correctly', () => {
    useTimerStore.setState({ activeTimer: makeTimer(), elapsedSeconds: 0 });

    for (let i = 0; i < 5; i++) {
      useTimerStore.getState().tickElapsed();
    }

    expect(useTimerStore.getState().elapsedSeconds).toBe(5);
  });

  it('elapsed seconds is floored (no fractional seconds)', () => {
    vi.setSystemTime(new Date('2026-03-31T12:00:00.500Z'));
    useTimerStore.getState().setActiveTimer(
      makeTimer({ startedAt: '2026-03-31T11:59:59.000Z' }),
    );

    expect(useTimerStore.getState().elapsedSeconds).toBe(1);
  });
});
