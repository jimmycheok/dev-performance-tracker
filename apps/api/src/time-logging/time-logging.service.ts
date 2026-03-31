import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { UserRole } from '@prisma/client';

@Injectable()
export class TimeLoggingService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('timer-alert') private readonly timerAlertQueue: Queue,
  ) {}

  async getActiveTimer(userId: string) {
    const timer = await this.prisma.activeTimer.findUnique({
      where: { userId },
      include: {
        task: { select: { id: true, title: true, project: { select: { id: true, name: true } } } },
      },
    });
    if (!timer) return null;

    const elapsedMinutes = Math.floor((Date.now() - timer.startedAt.getTime()) / 60000);
    return { ...timer, elapsedMinutes };
  }

  async startTimer(userId: string, taskId: string) {
    // Verify task exists and is not archived
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: { project: { select: { id: true, name: true } } },
    });
    if (!task) throw new NotFoundException('TASK_NOT_FOUND');
    if (task.isArchived) throw new UnprocessableEntityException('TASK_ARCHIVED');

    let previousTimeEntry = null;
    let previousTimerStopped = false;

    // Stop existing timer if any
    const existing = await this.prisma.activeTimer.findUnique({ where: { userId } });
    if (existing) {
      previousTimeEntry = await this._createTimeEntryFromTimer(existing);
      previousTimerStopped = true;
    }

    // Upsert new timer
    const timer = await this.prisma.activeTimer.upsert({
      where: { userId },
      update: { taskId, projectId: task.projectId, startedAt: new Date() },
      create: { userId, taskId, projectId: task.projectId },
    });

    // Enqueue 8-hour alert
    await this.timerAlertQueue.add(
      'check-alert',
      { userId, taskId, startedAt: timer.startedAt.toISOString() },
      { delay: 8 * 60 * 60 * 1000 }, // 8 hours in ms
    );

    return {
      userId: timer.userId,
      taskId: timer.taskId,
      projectId: timer.projectId,
      startedAt: timer.startedAt,
      previousTimerStopped,
      previousTimeEntry: previousTimeEntry
        ? {
            id: previousTimeEntry.id,
            taskId: previousTimeEntry.taskId,
            durationMinutes: previousTimeEntry.durationMinutes,
          }
        : null,
    };
  }

  async stopTimer(userId: string, options?: { description?: string; isBillable?: boolean }) {
    const timer = await this.prisma.activeTimer.findUnique({ where: { userId } });
    if (!timer) throw new NotFoundException('NO_ACTIVE_TIMER');

    const timeEntry = await this._createTimeEntryFromTimer(timer, options);
    return { timeEntry };
  }

  private async _createTimeEntryFromTimer(
    timer: { userId: string; taskId: string; projectId: string; startedAt: Date },
    options?: { description?: string; isBillable?: boolean },
  ) {
    const endTime = new Date();
    const durationMinutes = Math.max(
      1,
      Math.floor((endTime.getTime() - timer.startedAt.getTime()) / 60000),
    );

    const [timeEntry] = await this.prisma.$transaction([
      this.prisma.timeEntry.create({
        data: {
          taskId: timer.taskId,
          projectId: timer.projectId,
          userId: timer.userId,
          startTime: timer.startedAt,
          endTime,
          durationMinutes,
          date: new Date(timer.startedAt.toISOString().split('T')[0]),
          description: options?.description,
          isBillable: options?.isBillable ?? true,
          isManual: false,
        },
      }),
      this.prisma.activeTimer.delete({ where: { userId: timer.userId } }),
    ]);

    return timeEntry;
  }

  async getTimeEntries(
    userId: string,
    params: {
      projectId?: string;
      taskId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      isBillable?: boolean;
      page: number;
      limit: number;
    },
  ) {
    const { page, limit, projectId, taskId, dateFrom, dateTo, isBillable } = params;
    const skip = (page - 1) * limit;
    const take = Math.min(limit, 200);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const where = {
      userId,
      isArchived: false,
      ...(projectId && { projectId }),
      ...(taskId && { taskId }),
      ...(dateFrom && { date: { gte: dateFrom } }),
      ...(dateTo && { date: { lte: dateTo } }),
      ...(isBillable !== undefined && { isBillable }),
    };

    const [entries, total] = await Promise.all([
      this.prisma.timeEntry.findMany({
        where,
        skip,
        take,
        include: {
          task: { select: { id: true, title: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.timeEntry.count({ where }),
    ]);

    return {
      entries: entries.map((e) => ({
        ...e,
        isLocked: e.date < sevenDaysAgo,
      })),
      total,
    };
  }

  async getProjectTimeEntries(
    projectId: string,
    callerId: string,
    callerRole: UserRole,
    params: {
      userId?: string;
      weekOf?: Date;
      dateFrom?: Date;
      dateTo?: Date;
      isBillable?: boolean;
      page: number;
      limit: number;
    },
  ) {
    const { page, limit } = params;
    const skip = (page - 1) * limit;
    const take = Math.min(limit, 200);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    let dateWhere: Record<string, unknown> = {};
    if (params.weekOf) {
      const weekStart = new Date(params.weekOf);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6); // Sunday
      dateWhere = { date: { gte: weekStart, lte: weekEnd } };
    } else {
      if (params.dateFrom) dateWhere = { ...dateWhere, date: { gte: params.dateFrom } };
      if (params.dateTo) dateWhere = { ...dateWhere, date: { lte: params.dateTo } };
    }

    const where = {
      projectId,
      isArchived: false,
      ...dateWhere,
      ...(params.isBillable !== undefined && { isBillable: params.isBillable }),
      // Scope: developers see own entries only
      ...(callerRole === UserRole.DEVELOPER && { userId: callerId }),
      // Lead/Admin can filter by specific user
      ...(callerRole !== UserRole.DEVELOPER && params.userId && { userId: params.userId }),
    };

    const [entries, total] = await Promise.all([
      this.prisma.timeEntry.findMany({
        where,
        skip,
        take,
        include: {
          task: { select: { id: true, title: true } },
          project: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.timeEntry.count({ where }),
    ]);

    return {
      entries: entries.map((e) => ({ ...e, isLocked: e.date < sevenDaysAgo })),
      total,
    };
  }

  async createManualEntry(
    userId: string,
    data: {
      taskId: string;
      date: Date;
      startTime: Date;
      endTime: Date;
      description?: string;
      isBillable?: boolean;
    },
  ) {
    // Verify task exists
    const task = await this.prisma.task.findUnique({ where: { id: data.taskId } });
    if (!task) throw new NotFoundException('TASK_NOT_FOUND');

    // Reject future dates
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (data.date > today) throw new UnprocessableEntityException('FUTURE_DATE');

    // Check for overlap
    const dayStart = new Date(data.date.toISOString().split('T')[0]);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    const overlapping = await this.prisma.timeEntry.findFirst({
      where: {
        userId,
        isArchived: false,
        date: { gte: dayStart, lt: dayEnd },
        OR: [{ startTime: { lt: data.endTime }, endTime: { gt: data.startTime } }],
      },
    });
    if (overlapping) throw new UnprocessableEntityException('TIME_OVERLAP');

    const durationMinutes = Math.max(
      1,
      Math.floor((data.endTime.getTime() - data.startTime.getTime()) / 60000),
    );

    return this.prisma.timeEntry.create({
      data: {
        taskId: data.taskId,
        projectId: task.projectId,
        userId,
        startTime: data.startTime,
        endTime: data.endTime,
        durationMinutes,
        date: data.date,
        description: data.description,
        isBillable: data.isBillable ?? true,
        isManual: true,
      },
    });
  }

  async updateEntry(
    entryId: string,
    userId: string,
    data: {
      description?: string;
      startTime?: Date;
      endTime?: Date;
      isBillable?: boolean;
    },
  ) {
    const entry = await this.prisma.timeEntry.findUnique({ where: { id: entryId } });
    if (!entry) throw new NotFoundException('Entry not found');
    if (entry.userId !== userId) throw new ForbiddenException('Not your entry');

    // 7-day edit lock
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    if (entry.date < sevenDaysAgo) throw new ForbiddenException('ENTRY_LOCKED');

    // Check overlap if time is being updated
    if (data.startTime && data.endTime) {
      const overlapping = await this.prisma.timeEntry.findFirst({
        where: {
          userId,
          isArchived: false,
          id: { not: entryId },
          date: entry.date,
          OR: [{ startTime: { lt: data.endTime }, endTime: { gt: data.startTime } }],
        },
      });
      if (overlapping) throw new UnprocessableEntityException('TIME_OVERLAP');
    }

    const updateData: Record<string, unknown> = { ...data };
    if (data.startTime && data.endTime) {
      updateData.durationMinutes = Math.max(
        1,
        Math.floor((data.endTime.getTime() - data.startTime.getTime()) / 60000),
      );
    }

    return this.prisma.timeEntry.update({ where: { id: entryId }, data: updateData });
  }

  async archiveEntry(entryId: string, userId: string) {
    const entry = await this.prisma.timeEntry.findUnique({ where: { id: entryId } });
    if (!entry) throw new NotFoundException('Entry not found');
    if (entry.userId !== userId) throw new ForbiddenException('Not your entry');
    if (entry.isArchived) return entry;

    return this.prisma.timeEntry.update({
      where: { id: entryId },
      data: { isArchived: true },
    });
  }

  async getWeeklySummary(
    projectId: string,
    callerId: string,
    callerRole: UserRole,
    weekOf?: Date,
  ) {
    const referenceDate = weekOf ?? new Date();
    const dayOfWeek = referenceDate.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Monday
    const weekStart = new Date(referenceDate);
    weekStart.setDate(referenceDate.getDate() + diff);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const where = {
      projectId,
      isArchived: false,
      date: { gte: weekStart, lte: weekEnd },
      ...(callerRole === UserRole.DEVELOPER && { userId: callerId }),
    };

    const entries = await this.prisma.timeEntry.findMany({
      where,
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });

    // Group by user
    const byUser = new Map<
      string,
      {
        user: { id: string; name: string; avatarUrl: string | null };
        entries: typeof entries;
      }
    >();
    for (const entry of entries) {
      if (!byUser.has(entry.userId)) {
        byUser.set(entry.userId, { user: entry.user, entries: [] });
      }
      byUser.get(entry.userId)!.entries.push(entry);
    }

    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      days.push(d.toISOString().split('T')[0]);
    }

    const members = Array.from(byUser.values()).map(({ user, entries: userEntries }) => {
      const totalMinutes = userEntries.reduce((s, e) => s + (e.durationMinutes ?? 0), 0);
      const billableMinutes = userEntries
        .filter((e) => e.isBillable)
        .reduce((s, e) => s + (e.durationMinutes ?? 0), 0);
      const byDay: Record<string, number> = {};
      for (const day of days) byDay[day] = 0;
      for (const entry of userEntries) {
        const day = entry.date.toISOString().split('T')[0];
        if (day in byDay) byDay[day] += entry.durationMinutes ?? 0;
      }
      return {
        user,
        totalMinutes,
        billableMinutes,
        nonBillableMinutes: totalMinutes - billableMinutes,
        totalHours: (totalMinutes / 60).toFixed(2),
        byDay,
      };
    });

    const projectTotal = members.reduce(
      (acc, m) => ({
        totalMinutes: acc.totalMinutes + m.totalMinutes,
        billableMinutes: acc.billableMinutes + m.billableMinutes,
      }),
      { totalMinutes: 0, billableMinutes: 0 },
    );

    return {
      weekStart: weekStart.toISOString().split('T')[0],
      weekEnd: weekEnd.toISOString().split('T')[0],
      members,
      projectTotal: {
        ...projectTotal,
        totalHours: (projectTotal.totalMinutes / 60).toFixed(2),
      },
    };
  }
}
