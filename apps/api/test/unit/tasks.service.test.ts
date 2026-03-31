import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { TasksService } from '../../src/tasks/tasks.service';
import { TaskStatus, TaskPriority } from '@prisma/client';

// ── Prisma mock ────────────────────────────────────────────────────────────

type MockTx = {
  task: {
    updateMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  taskStatusHistory: {
    create: ReturnType<typeof vi.fn>;
  };
};

const mockTx: MockTx = {
  task: {
    updateMany: vi.fn(),
    update: vi.fn(),
  },
  taskStatusHistory: {
    create: vi.fn(),
  },
};

const mockPrisma = {
  task: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  taskStatusHistory: {
    create: vi.fn(),
  },
  activeTimer: {
    deleteMany: vi.fn(),
  },
  $transaction: vi.fn(async (callbackOrArray: unknown) => {
    if (typeof callbackOrArray === 'function') {
      return (callbackOrArray as (tx: MockTx) => Promise<unknown>)(mockTx);
    }
    // Array transaction: execute each promise
    const ops = callbackOrArray as Array<Promise<unknown>>;
    return Promise.all(ops);
  }),
};

// ── Service under test ─────────────────────────────────────────────────────

let service: TasksService;

beforeEach(() => {
  vi.clearAllMocks();
  // Reset tx mocks
  mockTx.task.updateMany.mockResolvedValue({ count: 0 });
  mockTx.task.update.mockResolvedValue({});
  mockTx.taskStatusHistory.create.mockResolvedValue({});

  service = new TasksService(mockPrisma as never);
});

// ── Tests ──────────────────────────────────────────────────────────────────

describe('TasksService.move()', () => {
  const projectId = 'proj-1';
  const taskId = 'task-1';
  const movedById = 'user-1';

  const baseTask = {
    id: taskId,
    projectId,
    status: TaskStatus.BACKLOG,
    position: 0,
    title: 'Test task',
    priority: TaskPriority.MEDIUM,
    isArchived: false,
  };

  it('throws NotFoundException for non-existent task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(
      service.move(taskId, TaskStatus.IN_PROGRESS, 0, movedById),
    ).rejects.toThrow(NotFoundException);
  });

  it('shifts tasks in target column with position >= toPosition up by 1', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(baseTask);
    mockTx.task.update.mockResolvedValue({ ...baseTask, status: TaskStatus.IN_PROGRESS, position: 0 });

    await service.move(taskId, TaskStatus.IN_PROGRESS, 0, movedById);

    expect(mockTx.task.updateMany).toHaveBeenCalledWith({
      where: {
        projectId,
        status: TaskStatus.IN_PROGRESS,
        position: { gte: 0 },
        id: { not: taskId },
        isArchived: false,
      },
      data: { position: { increment: 1 } },
    });
  });

  it('updates task status and position to target', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(baseTask);
    mockTx.task.update.mockResolvedValue({
      ...baseTask,
      status: TaskStatus.IN_PROGRESS,
      position: 2,
    });

    const result = await service.move(taskId, TaskStatus.IN_PROGRESS, 2, movedById);

    expect(mockTx.task.update).toHaveBeenCalledWith({
      where: { id: taskId },
      data: { status: TaskStatus.IN_PROGRESS, position: 2 },
    });
    expect(result.status).toBe(TaskStatus.IN_PROGRESS);
    expect(result.position).toBe(2);
  });

  it('creates a TaskStatusHistory record with correct from/to values', async () => {
    const taskAtPos1 = { ...baseTask, status: TaskStatus.BACKLOG, position: 1 };
    mockPrisma.task.findUnique.mockResolvedValue(taskAtPos1);
    mockTx.task.update.mockResolvedValue({
      ...taskAtPos1,
      status: TaskStatus.DONE,
      position: 0,
    });

    await service.move(taskId, TaskStatus.DONE, 0, movedById);

    expect(mockTx.taskStatusHistory.create).toHaveBeenCalledWith({
      data: {
        taskId,
        fromStatus: TaskStatus.BACKLOG,
        toStatus: TaskStatus.DONE,
        fromPosition: 1,
        toPosition: 0,
        movedById,
      },
    });
  });
});

// ──────────────────────────────────────────────────────────────────────────────

describe('TasksService.reorder()', () => {
  const projectId = 'proj-2';
  const taskId = 'task-2';

  const makeTask = (position: number) => ({
    id: taskId,
    projectId,
    status: TaskStatus.BACKLOG,
    position,
    title: 'Reorder test',
    priority: TaskPriority.LOW,
    isArchived: false,
  });

  it('throws NotFoundException for non-existent task', async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);

    await expect(service.reorder(taskId, 2)).rejects.toThrow(NotFoundException);
  });

  it('returns task unchanged when toPosition equals current position', async () => {
    const task = makeTask(1);
    mockPrisma.task.findUnique.mockResolvedValue(task);

    const result = await service.reorder(taskId, 1);

    // No transaction should be run
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(result).toBe(task);
  });

  it('moving DOWN: shifts tasks between old and new position up (decrement)', async () => {
    // Task at position 0, moving to position 3
    const task = makeTask(0);
    mockPrisma.task.findUnique.mockResolvedValue(task);
    mockTx.task.update.mockResolvedValue({ ...task, position: 3 });

    await service.reorder(taskId, 3);

    expect(mockTx.task.updateMany).toHaveBeenCalledWith({
      where: {
        projectId,
        status: TaskStatus.BACKLOG,
        position: { gt: 0, lte: 3 },
        id: { not: taskId },
        isArchived: false,
      },
      data: { position: { decrement: 1 } },
    });
  });

  it('moving UP: shifts tasks between new and old position down (increment)', async () => {
    // Task at position 4, moving to position 1
    const task = makeTask(4);
    mockPrisma.task.findUnique.mockResolvedValue(task);
    mockTx.task.update.mockResolvedValue({ ...task, position: 1 });

    await service.reorder(taskId, 1);

    expect(mockTx.task.updateMany).toHaveBeenCalledWith({
      where: {
        projectId,
        status: TaskStatus.BACKLOG,
        position: { gte: 1, lt: 4 },
        id: { not: taskId },
        isArchived: false,
      },
      data: { position: { increment: 1 } },
    });
  });

  it('moving to first position (0) shifts all above tasks down', async () => {
    const task = makeTask(5);
    mockPrisma.task.findUnique.mockResolvedValue(task);
    mockTx.task.update.mockResolvedValue({ ...task, position: 0 });

    await service.reorder(taskId, 0);

    expect(mockTx.task.updateMany).toHaveBeenCalledWith({
      where: {
        projectId,
        status: TaskStatus.BACKLOG,
        position: { gte: 0, lt: 5 },
        id: { not: taskId },
        isArchived: false,
      },
      data: { position: { increment: 1 } },
    });
  });

  it('updates the task to the new position', async () => {
    const task = makeTask(2);
    mockPrisma.task.findUnique.mockResolvedValue(task);
    mockTx.task.update.mockResolvedValue({ ...task, position: 5 });

    const result = await service.reorder(taskId, 5);

    expect(mockTx.task.update).toHaveBeenCalledWith({
      where: { id: taskId },
      data: { position: 5 },
    });
    expect(result.position).toBe(5);
  });
});

// ──────────────────────────────────────────────────────────────────────────────

describe('TasksService.archive()', () => {
  const taskId = 'task-archive';

  it('deletes ActiveTimer if one exists for the task', async () => {
    // $transaction with array: mock resolves each op
    mockPrisma.activeTimer.deleteMany.mockResolvedValue({ count: 1 });
    mockPrisma.task.update.mockResolvedValue({ id: taskId, isArchived: true });

    await service.archive(taskId);

    expect(mockPrisma.activeTimer.deleteMany).toHaveBeenCalledWith({
      where: { taskId },
    });
  });

  it('sets isArchived to true on the task', async () => {
    mockPrisma.activeTimer.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.task.update.mockResolvedValue({ id: taskId, isArchived: true });

    await service.archive(taskId);

    expect(mockPrisma.task.update).toHaveBeenCalledWith({
      where: { id: taskId },
      data: { isArchived: true },
    });
  });

  it('runs both operations in a transaction', async () => {
    mockPrisma.activeTimer.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.task.update.mockResolvedValue({ id: taskId, isArchived: true });

    await service.archive(taskId);

    // $transaction should have been called with an array (parallel batch)
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(
      expect.arrayContaining([expect.anything(), expect.anything()]),
    );
  });
});
