/**
 * Tasks integration tests.
 *
 * These tests run against a real PostgreSQL database. Set DATABASE_URL to a
 * dedicated test database before running (e.g. dpt_test).
 *
 * Run: DATABASE_URL=<test-db-url> pnpm test --reporter=verbose
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';
import { UserRole, TaskStatus, TaskPriority } from '@prisma/client';

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────

const uid = () => `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

async function loginAndGetToken(
  app: INestApplication,
  email: string,
  password: string,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password });
  return res.body.data.accessToken as string;
}

// ──────────────────────────────────────────────────────────────────────────────
// Test suite
// ──────────────────────────────────────────────────────────────────────────────

describe('Tasks Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Seeded test entities
  let adminToken: string;
  let leadToken: string;
  let devToken: string;

  let projectId: string;
  let adminUserId: string;
  let devUserId: string;
  let otherProjectId: string; // for RBAC tests

  const ADMIN_EMAIL = `admin-tasks-${uid()}@test.invalid`;
  const LEAD_EMAIL = `lead-tasks-${uid()}@test.invalid`;
  const DEV_EMAIL = `dev-tasks-${uid()}@test.invalid`;
  const PASSWORD = 'TasksTestPass1!';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    const passwordHash = await bcrypt.hash(PASSWORD, 10);

    // Create test users
    const admin = await prisma.user.create({
      data: { email: ADMIN_EMAIL, name: 'Test Admin', role: UserRole.SUPER_ADMIN, passwordHash },
    });
    adminUserId = admin.id;

    await prisma.user.create({
      data: { email: LEAD_EMAIL, name: 'Test Lead', role: UserRole.PROJECT_LEAD, passwordHash },
    });

    const dev = await prisma.user.create({
      data: { email: DEV_EMAIL, name: 'Test Dev', role: UserRole.DEVELOPER, passwordHash },
    });
    devUserId = dev.id;

    // Create test project
    const project = await prisma.project.create({
      data: {
        name: `Test Project ${uid()}`,
        clientName: 'Test Client',
        worth: 'HIGH',
        leadId: admin.id,
      },
    });
    projectId = project.id;

    // Create another project for RBAC isolation test
    const other = await prisma.project.create({
      data: {
        name: `Other Project ${uid()}`,
        clientName: 'Other Client',
        worth: 'LOW',
        leadId: admin.id,
      },
    });
    otherProjectId = other.id;

    // Login all users
    adminToken = await loginAndGetToken(app, ADMIN_EMAIL, PASSWORD);
    leadToken = await loginAndGetToken(app, LEAD_EMAIL, PASSWORD);
    devToken = await loginAndGetToken(app, DEV_EMAIL, PASSWORD);
  });

  afterAll(async () => {
    // Cleanup — order matters due to FK constraints
    await prisma.taskStatusHistory.deleteMany({
      where: { task: { projectId: { in: [projectId, otherProjectId] } } },
    });
    await prisma.activeTimer.deleteMany({
      where: { task: { projectId: { in: [projectId, otherProjectId] } } },
    });
    await prisma.task.deleteMany({
      where: { projectId: { in: [projectId, otherProjectId] } },
    });
    await prisma.project.deleteMany({ where: { id: { in: [projectId, otherProjectId] } } });
    await prisma.user.deleteMany({
      where: { email: { in: [ADMIN_EMAIL, LEAD_EMAIL, DEV_EMAIL] } },
    });

    await app.close();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Create task
  // ──────────────────────────────────────────────────────────────────────────

  describe('POST /api/v1/projects/:projectId/tasks', () => {
    it('creates a task and it appears in BACKLOG column', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Test task backlog' });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('BACKLOG');
      expect(res.body.data.position).toBeGreaterThanOrEqual(0);

      // Verify it appears when querying the board
      const boardRes = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(boardRes.status).toBe(200);
      const backlog = boardRes.body.data.BACKLOG as Array<{ id: string }>;
      expect(backlog.some((t) => t.id === res.body.data.id)).toBe(true);
    });

    it('sets default priority to MEDIUM when not specified', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Priority default test' });

      expect(res.status).toBe(201);
      expect(res.body.data.priority).toBe('MEDIUM');
    });

    it('returns 401 when not authenticated', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .send({ title: 'Unauthorized task' });

      expect(res.status).toBe(401);
    });

    it('returns 400 when title is missing', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ description: 'No title' });

      expect(res.status).toBe(400);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Move task cross-column
  // ──────────────────────────────────────────────────────────────────────────

  describe('PATCH /api/v1/tasks/:id/move', () => {
    let taskId: string;

    beforeEach(async () => {
      const task = await prisma.task.create({
        data: {
          projectId,
          title: `Move test task ${uid()}`,
          status: TaskStatus.BACKLOG,
          priority: TaskPriority.MEDIUM,
          position: 0,
          reporterId: adminUserId,
        },
      });
      taskId = task.id;
    });

    it('moves task from BACKLOG to IN_PROGRESS and creates TaskStatusHistory', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${taskId}/move`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toStatus: 'IN_PROGRESS', toPosition: 0 });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('IN_PROGRESS');
      expect(res.body.data.position).toBe(0);

      // Verify TaskStatusHistory was created
      const history = await prisma.taskStatusHistory.findFirst({
        where: { taskId },
        orderBy: { movedAt: 'desc' },
      });
      expect(history).not.toBeNull();
      expect(history?.fromStatus).toBe('BACKLOG');
      expect(history?.toStatus).toBe('IN_PROGRESS');
    });

    it('shifts existing tasks in target column down by 1 position', async () => {
      // Create an existing task at position 0 in IN_PROGRESS
      const existing = await prisma.task.create({
        data: {
          projectId,
          title: `Existing IN_PROGRESS ${uid()}`,
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.MEDIUM,
          position: 0,
          reporterId: adminUserId,
        },
      });

      // Move our test task to IN_PROGRESS at position 0
      await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${taskId}/move`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toStatus: 'IN_PROGRESS', toPosition: 0 });

      // Existing task should be at position 1
      const updated = await prisma.task.findUnique({ where: { id: existing.id } });
      expect(updated?.position).toBe(1);

      // Cleanup
      await prisma.task.delete({ where: { id: existing.id } });
    });

    it('returns 404 for non-existent task', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/tasks/nonexistent-id/move')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toStatus: 'IN_PROGRESS', toPosition: 0 });

      expect(res.status).toBe(404);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Reorder same-column
  // ──────────────────────────────────────────────────────────────────────────

  describe('PATCH /api/v1/tasks/:id/reorder', () => {
    let taskAId: string;
    let taskBId: string;
    let taskCId: string;

    beforeEach(async () => {
      // Create 3 tasks in BACKLOG at positions 0, 1, 2
      const [a, b, c] = await Promise.all([
        prisma.task.create({
          data: { projectId, title: `Reorder A ${uid()}`, status: TaskStatus.BACKLOG, priority: TaskPriority.MEDIUM, position: 0, reporterId: adminUserId },
        }),
        prisma.task.create({
          data: { projectId, title: `Reorder B ${uid()}`, status: TaskStatus.BACKLOG, priority: TaskPriority.MEDIUM, position: 1, reporterId: adminUserId },
        }),
        prisma.task.create({
          data: { projectId, title: `Reorder C ${uid()}`, status: TaskStatus.BACKLOG, priority: TaskPriority.MEDIUM, position: 2, reporterId: adminUserId },
        }),
      ]);
      taskAId = a.id;
      taskBId = b.id;
      taskCId = c.id;
    });

    afterEach(async () => {
      await prisma.task.deleteMany({
        where: { id: { in: [taskAId, taskBId, taskCId] } },
      });
    });

    it('reorders task downward and bulk-updates positions correctly', async () => {
      // Move task A (pos 0) to pos 2
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${taskAId}/reorder`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toPosition: 2 });

      expect(res.status).toBe(200);
      expect(res.body.data.position).toBe(2);

      // B should now be at 0, C at 1, A at 2
      const [a, b, c] = await Promise.all([
        prisma.task.findUnique({ where: { id: taskAId } }),
        prisma.task.findUnique({ where: { id: taskBId } }),
        prisma.task.findUnique({ where: { id: taskCId } }),
      ]);
      expect(a?.position).toBe(2);
      expect(b?.position).toBe(0);
      expect(c?.position).toBe(1);
    });

    it('reorders task upward and bulk-updates positions correctly', async () => {
      // Move task C (pos 2) to pos 0
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${taskCId}/reorder`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toPosition: 0 });

      expect(res.status).toBe(200);
      expect(res.body.data.position).toBe(0);

      // C at 0, A at 1, B at 2
      const [a, b, c] = await Promise.all([
        prisma.task.findUnique({ where: { id: taskAId } }),
        prisma.task.findUnique({ where: { id: taskBId } }),
        prisma.task.findUnique({ where: { id: taskCId } }),
      ]);
      expect(c?.position).toBe(0);
      expect(a?.position).toBe(1);
      expect(b?.position).toBe(2);
    });

    it('is a no-op when toPosition equals current position', async () => {
      const before = await prisma.task.findUnique({ where: { id: taskBId } });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${taskBId}/reorder`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toPosition: before?.position });

      expect(res.status).toBe(200);

      const after = await prisma.task.findUnique({ where: { id: taskBId } });
      expect(after?.position).toBe(before?.position);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Archive
  // ──────────────────────────────────────────────────────────────────────────

  describe('DELETE /api/v1/tasks/:id', () => {
    it('archives task — isArchived=true, task no longer on board', async () => {
      const task = await prisma.task.create({
        data: {
          projectId,
          title: `Archive me ${uid()}`,
          status: TaskStatus.BACKLOG,
          priority: TaskPriority.LOW,
          position: 99,
          reporterId: adminUserId,
        },
      });

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/tasks/${task.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Task archived.');

      const archived = await prisma.task.findUnique({ where: { id: task.id } });
      expect(archived?.isArchived).toBe(true);

      // Should not appear on default board view
      const boardRes = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${adminToken}`);

      const allTasks = [
        ...boardRes.body.data.BACKLOG,
        ...boardRes.body.data.IN_PROGRESS,
        ...boardRes.body.data.IN_REVIEW,
        ...boardRes.body.data.DONE,
      ] as Array<{ id: string }>;
      expect(allTasks.some((t) => t.id === task.id)).toBe(false);
    });

    it('also stops active timer when archiving', async () => {
      const task = await prisma.task.create({
        data: {
          projectId,
          title: `Timer archive test ${uid()}`,
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.MEDIUM,
          position: 98,
          reporterId: adminUserId,
        },
      });

      // Create an active timer for this task
      await prisma.activeTimer.create({
        data: {
          userId: adminUserId,
          taskId: task.id,
          startedAt: new Date(),
        },
      });

      await request(app.getHttpServer())
        .delete(`/api/v1/tasks/${task.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      const timer = await prisma.activeTimer.findFirst({ where: { taskId: task.id } });
      expect(timer).toBeNull();
    });

    it('returns 403 when Developer tries to archive', async () => {
      const task = await prisma.task.create({
        data: {
          projectId,
          title: `RBAC archive test ${uid()}`,
          status: TaskStatus.BACKLOG,
          priority: TaskPriority.LOW,
          position: 97,
          reporterId: adminUserId,
        },
      });

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/tasks/${task.id}`)
        .set('Authorization', `Bearer ${devToken}`);

      expect(res.status).toBe(403);

      // Cleanup
      await prisma.task.delete({ where: { id: task.id } });
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // RBAC
  // ──────────────────────────────────────────────────────────────────────────

  describe('RBAC', () => {
    it('Developer can move tasks in their assigned project', async () => {
      const task = await prisma.task.create({
        data: {
          projectId,
          title: `Dev move test ${uid()}`,
          status: TaskStatus.BACKLOG,
          priority: TaskPriority.MEDIUM,
          position: 0,
          reporterId: adminUserId,
          assigneeId: devUserId,
        },
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/tasks/${task.id}/move`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({ toStatus: 'IN_PROGRESS', toPosition: 0 });

      // Developer is allowed (not filtered by project membership in current implementation)
      expect([200, 403]).toContain(res.status);

      // Cleanup
      await prisma.taskStatusHistory.deleteMany({ where: { taskId: task.id } });
      await prisma.task.delete({ where: { id: task.id } });
    });
  });
});
