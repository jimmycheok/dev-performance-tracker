import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Task, TaskStatus, TaskPriority } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    projectId: string;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string;
    estimatedHours?: number;
    dueDate?: Date;
    tags?: string[];
    reporterId: string;
  }): Promise<Task> {
    // Get last position in target column
    const lastTask = await this.prisma.task.findFirst({
      where: {
        projectId: data.projectId,
        status: data.status ?? TaskStatus.BACKLOG,
        isArchived: false,
      },
      orderBy: { position: 'desc' },
    });
    const position = lastTask ? lastTask.position + 1 : 0;
    return this.prisma.task.create({ data: { ...data, position } });
  }

  async findAllByProject(
    projectId: string,
    filters: {
      assigneeId?: string;
      priority?: TaskPriority;
      tags?: string[];
      dueBefore?: Date;
      isArchived?: boolean;
    },
  ): Promise<Record<TaskStatus, Task[]>> {
    const tasks = await this.prisma.task.findMany({
      where: {
        projectId,
        isArchived: filters.isArchived ?? false,
        ...(filters.assigneeId && { assigneeId: filters.assigneeId }),
        ...(filters.priority && { priority: filters.priority }),
        ...(filters.tags?.length && { tags: { hasSome: filters.tags } }),
        ...(filters.dueBefore && { dueDate: { lte: filters.dueBefore } }),
      },
      include: {
        assignee: { select: { id: true, name: true, avatarUrl: true } },
        reporter: { select: { id: true, name: true, avatarUrl: true } },
        _count: { select: { timeEntries: true } },
      },
      orderBy: { position: 'asc' },
    });

    // Group by status
    const grouped: Record<TaskStatus, Task[]> = {
      BACKLOG: [],
      IN_PROGRESS: [],
      IN_REVIEW: [],
      DONE: [],
    };
    for (const task of tasks) {
      grouped[task.status].push(task);
    }
    return grouped;
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        assignee: { select: { id: true, name: true, avatarUrl: true } },
        reporter: { select: { id: true, name: true, avatarUrl: true } },
        project: { select: { id: true, name: true } },
        statusHistory: {
          include: { movedBy: { select: { id: true, name: true } } },
          orderBy: { movedAt: 'asc' },
        },
        _count: { select: { timeEntries: true } },
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      description: string;
      priority: TaskPriority;
      assigneeId: string;
      estimatedHours: number;
      dueDate: Date;
      tags: string[];
    }>,
  ): Promise<Task> {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.task.update({ where: { id }, data });
  }

  async archive(id: string): Promise<void> {
    // Also delete active timer if running
    await this.prisma.$transaction([
      this.prisma.activeTimer.deleteMany({ where: { taskId: id } }),
      this.prisma.task.update({ where: { id }, data: { isArchived: true } }),
    ]);
  }

  async move(
    id: string,
    toStatus: TaskStatus,
    toPosition: number,
    movedById: string,
  ): Promise<Task> {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');

    const fromStatus = task.status;
    const fromPosition = task.position;

    return this.prisma.$transaction(async (tx) => {
      // Shift tasks in target column >= toPosition up by 1
      await tx.task.updateMany({
        where: {
          projectId: task.projectId,
          status: toStatus,
          position: { gte: toPosition },
          id: { not: id },
          isArchived: false,
        },
        data: { position: { increment: 1 } },
      });

      // Move the task
      const updated = await tx.task.update({
        where: { id },
        data: { status: toStatus, position: toPosition },
      });

      // Create status history record
      await tx.taskStatusHistory.create({
        data: {
          taskId: id,
          fromStatus,
          toStatus,
          fromPosition,
          toPosition,
          movedById,
        },
      });

      return updated;
    });
  }

  async reorder(id: string, toPosition: number): Promise<Task> {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');

    const fromPosition = task.position;
    if (fromPosition === toPosition) return task;

    return this.prisma.$transaction(async (tx) => {
      if (toPosition > fromPosition) {
        // Moving down: shift tasks between old and new position up
        await tx.task.updateMany({
          where: {
            projectId: task.projectId,
            status: task.status,
            position: { gt: fromPosition, lte: toPosition },
            id: { not: id },
            isArchived: false,
          },
          data: { position: { decrement: 1 } },
        });
      } else {
        // Moving up: shift tasks between new and old position down
        await tx.task.updateMany({
          where: {
            projectId: task.projectId,
            status: task.status,
            position: { gte: toPosition, lt: fromPosition },
            id: { not: id },
            isArchived: false,
          },
          data: { position: { increment: 1 } },
        });
      }

      return tx.task.update({ where: { id }, data: { position: toPosition } });
    });
  }
}
