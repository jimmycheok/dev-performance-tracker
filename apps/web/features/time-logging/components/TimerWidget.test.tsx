import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useTimerStore } from '@/store/timer.store';

vi.mock('../hooks/useTimer', () => ({
  useTimer: () => ({
    stopTimer: mockStopTimer,
    isStoppingTimer: false,
  }),
}));

const mockStopTimer = vi.fn();

const makeTimer = () => ({
  userId: 'u1',
  taskId: 't1',
  projectId: 'p1',
  startedAt: new Date(Date.now() - 3661000).toISOString(),
  elapsedMinutes: 61,
  task: { id: 't1', title: 'Implement login flow' },
  project: { id: 'p1', name: 'DPT' },
});

describe('TimerWidget', () => {
  beforeEach(() => {
    useTimerStore.setState({ activeTimer: null, elapsedSeconds: 0 });
    mockStopTimer.mockClear();
  });

  async function renderWidget() {
    const { TimerWidget } = await import('./TimerWidget');
    return render(<TimerWidget />);
  }

  it('renders nothing when no active timer', async () => {
    const { container } = await renderWidget();
    expect(container.innerHTML).toBe('');
  });

  it('renders elapsed time and task title when timer is active', async () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.setState({ elapsedSeconds: 3661 }); // 01:01:01

    await renderWidget();

    expect(screen.getByText('01:01:01')).toBeInTheDocument();
    expect(screen.getByText('Implement login flow')).toBeInTheDocument();
  });

  it('displays time in HH:MM:SS format', async () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.setState({ elapsedSeconds: 45296 }); // 12:34:56

    await renderWidget();

    expect(screen.getByText('12:34:56')).toBeInTheDocument();
  });

  it('calls stopTimer when stop button is clicked', async () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.setState({ elapsedSeconds: 60 });

    await renderWidget();

    const stopButton = screen.getByTitle('Stop timer');
    fireEvent.click(stopButton);

    expect(mockStopTimer).toHaveBeenCalledOnce();
  });

  it('formats zero elapsed as 00:00:00', async () => {
    useTimerStore.getState().setActiveTimer(makeTimer());
    useTimerStore.setState({ elapsedSeconds: 0 });

    await renderWidget();

    expect(screen.getByText('00:00:00')).toBeInTheDocument();
  });
});
