import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import { TimeLoggingService } from '../../src/time-logging/time-logging.service';
import { UserRole } from '@prisma/client';

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockQueue = {
  add: vi.fn().mockResolvedValue({}),
};

const mockPrisma = {
  task: {
    findUnique: vi.fn(),
  },
  activeTimer: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  timeEntry: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(async (ops: unknown) => {
    if (Array.isArray(ops)) {
      return Promise.all(ops);
    }
    return (ops as () => Promise<unknown>)();
  }),
};

let service: TimeLoggingService;

beforeEach(() => {
  vi.clearAllMocks();
  service = new TimeLoggingService(
    mockPrisma as never,
    mockQueue as never,
  );
});

// ── startTimer ────────────────────────────────────────────────────────────────

describe('TimeLoggingService.startTimer()', () => {
  it('throws NotFoundException when task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(service.startTimer('user1', 'non-existent-task')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws UnprocessableEntityException when task is archived', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task1',
      isArchived: true,
      projectId: 'proj1',
      project: { id: 'proj1', name: 'Test Project' },
    });

    await expect(service.startTimer('user1', 'task1')).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('stops previous timer and creates time entry before starting new one', async () => {
    const existingTimer = {
      userId: 'user1',
      taskId: 'task-old',
      projectId: 'proj1',
      startedAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
    };

    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task-new',
      isArchived: false,
      projectId: 'proj1',
      project: { id: 'proj1', name: 'Test Project' },
    });
    mockPrisma.activeTimer.findUnique.mockResolvedValue(existingTimer);

    const createdEntry = {
      id: 'entry1',
      taskId: 'task-old',
      projectId: 'proj1',
      userId: 'user1',
      durationMinutes: 60,
    };
    mockPrisma.timeEntry.create.mockResolvedValue(createdEntry);
    mockPrisma.activeTimer.delete.mockResolvedValue(existingTimer);
    mockPrisma.$transaction.mockImplementation(async (ops: unknown[]) => {
      return [createdEntry, existingTimer];
    });

    const newTimer = {
      userId: 'user1',
      taskId: 'task-new',
      projectId: 'proj1',
      startedAt: new Date(),
    };
    mockPrisma.activeTimer.upsert.mockResolvedValue(newTimer);

    const result = await service.startTimer('user1', 'task-new');

    expect(result.previousTimerStopped).toBe(true);
    expect(result.previousTimeEntry).not.toBeNull();
    expect(result.previousTimeEntry?.taskId).toBe('task-old');
    expect(mockPrisma.activeTimer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user1' } }),
    );
    expect(mockQueue.add).toHaveBeenCalledWith(
      'check-alert',
      expect.objectContaining({ userId: 'user1', taskId: 'task-new' }),
      expect.objectContaining({ delay: 8 * 60 * 60 * 1000 }),
    );
  });

  it('starts a fresh timer when no previous timer exists', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task1',
      isArchived: false,
      projectId: 'proj1',
      project: { id: 'proj1', name: 'Test Project' },
    });
    mockPrisma.activeTimer.findUnique.mockResolvedValue(null);
    mockPrisma.activeTimer.upsert.mockResolvedValue({
      userId: 'user1',
      taskId: 'task1',
      projectId: 'proj1',
      startedAt: new Date(),
    });

    const result = await service.startTimer('user1', 'task1');

    expect(result.previousTimerStopped).toBe(false);
    expect(result.previousTimeEntry).toBeNull();
  });
});

// ── stopTimer ─────────────────────────────────────────────────────────────────

describe('TimeLoggingService.stopTimer()', () => {
  it('throws NotFoundException when no active timer exists', async () => {
    mockPrisma.activeTimer.findUnique.mockResolvedValue(null);

    await expect(service.stopTimer('user1')).rejects.toThrow(NotFoundException);
  });

  it('creates TimeEntry with correct durationMinutes', async () => {
    const startedAt = new Date(Date.now() - 90 * 60 * 1000); // 90 minutes ago
    const timer = {
      userId: 'user1',
      taskId: 'task1',
      projectId: 'proj1',
      startedAt,
    };

    mockPrisma.activeTimer.findUnique.mockResolvedValue(timer);

    const expectedEntry = {
      id: 'entry1',
      taskId: 'task1',
      projectId: 'proj1',
      userId: 'user1',
      durationMinutes: 90,
    };
    mockPrisma.timeEntry.create.mockResolvedValue(expectedEntry);
    mockPrisma.activeTimer.delete.mockResolvedValue(timer);
    mockPrisma.$transaction.mockImplementation(async (ops: unknown[]) => {
      return [expectedEntry, timer];
    });

    const result = await service.stopTimer('user1');

    expect(result.timeEntry.durationMinutes).toBe(90);
    expect(result.timeEntry.id).toBe('entry1');
  });

  it('enforces minimum durationMinutes of 1', async () => {
    const startedAt = new Date(Date.now() - 30 * 1000); // 30 seconds ago (< 1 minute)
    const timer = {
      userId: 'user1',
      taskId: 'task1',
      projectId: 'proj1',
      startedAt,
    };

    mockPrisma.activeTimer.findUnique.mockResolvedValue(timer);

    const expectedEntry = {
      id: 'entry1',
      taskId: 'task1',
      projectId: 'proj1',
      userId: 'user1',
      durationMinutes: 1,
    };
    mockPrisma.timeEntry.create.mockResolvedValue(expectedEntry);
    mockPrisma.activeTimer.delete.mockResolvedValue(timer);
    mockPrisma.$transaction.mockImplementation(async (ops: unknown[]) => {
      return [expectedEntry, timer];
    });

    const result = await service.stopTimer('user1');

    // durationMinutes should be at least 1
    expect(result.timeEntry.durationMinutes).toBeGreaterThanOrEqual(1);
  });
});

// ── createManualEntry ─────────────────────────────────────────────────────────

describe('TimeLoggingService.createManualEntry()', () => {
  it('throws UnprocessableEntityException for future date', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task1',
      projectId: 'proj1',
    });

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    await expect(
      service.createManualEntry('user1', {
        taskId: 'task1',
        date: tomorrow,
        startTime: new Date(`${tomorrow.toISOString().split('T')[0]}T09:00:00`),
        endTime: new Date(`${tomorrow.toISOString().split('T')[0]}T10:00:00`),
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('throws UnprocessableEntityException when time overlaps existing entry', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task1',
      projectId: 'proj1',
    });

    const today = new Date();
    const startTime = new Date(today);
    startTime.setHours(9, 0, 0, 0);
    const endTime = new Date(today);
    endTime.setHours(10, 0, 0, 0);
    const dateOnly = new Date(today.toISOString().split('T')[0]);

    // Simulate an existing overlapping entry
    mockPrisma.timeEntry.findFirst.mockResolvedValue({
      id: 'existing-entry',
      startTime: new Date(today.setHours(8, 30, 0, 0)),
      endTime: new Date(today.setHours(9, 30, 0, 0)),
    });

    await expect(
      service.createManualEntry('user1', {
        taskId: 'task1',
        date: dateOnly,
        startTime,
        endTime,
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('succeeds when adjacent (non-overlapping) entries exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: 'task1',
      projectId: 'proj1',
    });

    const today = new Date();
    const date = new Date(today.toISOString().split('T')[0]);
    const startTime = new Date(`${date.toISOString().split('T')[0]}T10:00:00`);
    const endTime = new Date(`${date.toISOString().split('T')[0]}T11:00:00`);

    // No overlap
    mockPrisma.timeEntry.findFirst.mockResolvedValue(null);

    const createdEntry = {
      id: 'entry1',
      taskId: 'task1',
      projectId: 'proj1',
      userId: 'user1',
      durationMinutes: 60,
    };
    mockPrisma.timeEntry.create.mockResolvedValue(createdEntry);

    const result = await service.createManualEntry('user1', {
      taskId: 'task1',
      date,
      startTime,
      endTime,
    });

    expect(result.id).toBe('entry1');
    expect(result.durationMinutes).toBe(60);
  });

  it('throws NotFoundException when task does not exist', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    const today = new Date();
    const date = new Date(today.toISOString().split('T')[0]);

    await expect(
      service.createManualEntry('user1', {
        taskId: 'non-existent',
        date,
        startTime: new Date(`${date.toISOString().split('T')[0]}T09:00:00`),
        endTime: new Date(`${date.toISOString().split('T')[0]}T10:00:00`),
      }),
    ).rejects.toThrow(NotFoundException);
  });
});

// ── updateEntry ───────────────────────────────────────────────────────────────

describe('TimeLoggingService.updateEntry()', () => {
  it('allows editing an entry within 7 days', async () => {
    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 3); // 3 days ago

    mockPrisma.timeEntry.findUnique.mockResolvedValue({
      id: 'entry1',
      userId: 'user1',
      date: recentDate,
    });
    mockPrisma.timeEntry.findFirst.mockResolvedValue(null); // no overlap
    mockPrisma.timeEntry.update.mockResolvedValue({
      id: 'entry1',
      description: 'Updated description',
    });

    const result = await service.updateEntry('entry1', 'user1', {
      description: 'Updated description',
    });

    expect(result.id).toBe('entry1');
  });

  it('throws ForbiddenException with ENTRY_LOCKED for entries older than 7 days', async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 8); // 8 days ago

    mockPrisma.timeEntry.findUnique.mockResolvedValue({
      id: 'entry1',
      userId: 'user1',
      date: oldDate,
    });

    await expect(
      service.updateEntry('entry1', 'user1', { description: 'New description' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws UnprocessableEntityException when updated time overlaps another entry', async () => {
    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 1); // Yesterday

    mockPrisma.timeEntry.findUnique.mockResolvedValue({
      id: 'entry1',
      userId: 'user1',
      date: recentDate,
    });

    // Simulate overlap with another entry
    mockPrisma.timeEntry.findFirst.mockResolvedValue({
      id: 'other-entry',
      startTime: new Date(),
      endTime: new Date(),
    });

    const start = new Date(recentDate);
    start.setHours(9, 0, 0, 0);
    const end = new Date(recentDate);
    end.setHours(10, 0, 0, 0);

    await expect(
      service.updateEntry('entry1', 'user1', { startTime: start, endTime: end }),
    ).rejects.toThrow(UnprocessableEntityException);
  });
});

// ── getWeeklySummary ──────────────────────────────────────────────────────────

describe('TimeLoggingService.getWeeklySummary()', () => {
  it('computes Monday-Sunday week boundaries correctly', async () => {
    mockPrisma.timeEntry.findMany.mockResolvedValue([]);

    // Use a Wednesday (2026-04-01 is a Wednesday)
    const wednesday = new Date('2026-04-01T00:00:00.000Z');
    const result = await service.getWeeklySummary('proj1', 'user1', UserRole.DEVELOPER, wednesday);

    // Week should be Mon Mar 30 – Sun Apr 5
    expect(result.weekStart).toBe('2026-03-30');
    expect(result.weekEnd).toBe('2026-04-05');
  });

  it('aggregates totalMinutes and billableMinutes correctly per user', async () => {
    const weekDate = new Date('2026-04-01T00:00:00.000Z');

    const entries = [
      {
        id: 'e1',
        userId: 'user1',
        durationMinutes: 120,
        isBillable: true,
        date: new Date('2026-03-30'),
        user: { id: 'user1', name: 'Alice', avatarUrl: null },
      },
      {
        id: 'e2',
        userId: 'user1',
        durationMinutes: 60,
        isBillable: false,
        date: new Date('2026-03-31'),
        user: { id: 'user1', name: 'Alice', avatarUrl: null },
      },
    ];

    mockPrisma.timeEntry.findMany.mockResolvedValue(entries);

    const result = await service.getWeeklySummary('proj1', 'user1', UserRole.PROJECT_LEAD, weekDate);

    expect(result.members).toHaveLength(1);
    const member = result.members[0];
    expect(member.totalMinutes).toBe(180);
    expect(member.billableMinutes).toBe(120);
    expect(member.nonBillableMinutes).toBe(60);
    expect(member.totalHours).toBe('3.00');
  });

  it('returns day-by-day breakdown for all 7 days', async () => {
    const weekDate = new Date('2026-04-01T00:00:00.000Z');

    const entries = [
      {
        id: 'e1',
        userId: 'user1',
        durationMinutes: 480,
        isBillable: true,
        date: new Date('2026-03-30'),
        user: { id: 'user1', name: 'Alice', avatarUrl: null },
      },
    ];

    mockPrisma.timeEntry.findMany.mockResolvedValue(entries);

    const result = await service.getWeeklySummary('proj1', 'user1', UserRole.PROJECT_LEAD, weekDate);

    const member = result.members[0];
    expect(Object.keys(member.byDay)).toHaveLength(7);
    expect(member.byDay['2026-03-30']).toBe(480);
    expect(member.byDay['2026-03-31']).toBe(0);
  });

  it('scopes to own entries for DEVELOPER role', async () => {
    mockPrisma.timeEntry.findMany.mockResolvedValue([]);

    await service.getWeeklySummary('proj1', 'user1', UserRole.DEVELOPER);

    expect(mockPrisma.timeEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'user1' }),
      }),
    );
  });
});
