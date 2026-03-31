import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import * as React from 'react';
import { TimerAlertEmail } from '../email/templates/timer-alert';

export interface TimerAlertJobData {
  userId: string;
  taskId: string;
  startedAt: string;
}

@Processor('timer-alert')
export class TimerAlertProcessor extends WorkerHost {
  private readonly logger = new Logger(TimerAlertProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {
    super();
  }

  async process(job: Job<TimerAlertJobData>): Promise<void> {
    const { userId, taskId, startedAt } = job.data;

    this.logger.log(
      `Processing timer alert for user ${userId}, task ${taskId}`,
    );

    // Check if timer is still active AND still for the same task started at the same time
    const activeTimer = await this.prisma.activeTimer.findUnique({ where: { userId } });
    if (!activeTimer) return; // timer was stopped
    if (activeTimer.taskId !== taskId) return; // different task running now
    if (activeTimer.startedAt.toISOString() !== startedAt) return; // timer was restarted

    // Fetch user + task for email
    const [user, task] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true },
      }),
      this.prisma.task.findUnique({
        where: { id: taskId },
        select: { title: true },
      }),
    ]);

    if (!user || !task) return;

    const elapsedHours = Math.floor(
      (Date.now() - activeTimer.startedAt.getTime()) / 3600000,
    );

    await this.emailService.sendEmail(
      user.email,
      `Timer Alert: ${elapsedHours}h running on "${task.title}"`,
      React.createElement(TimerAlertEmail, {
        userName: user.name,
        taskTitle: task.title,
        elapsedHours,
      }),
    );
  }
}
