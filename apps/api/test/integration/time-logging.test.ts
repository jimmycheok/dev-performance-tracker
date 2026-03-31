/**
 * Time Logging integration tests.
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

describe('Time Logging Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminToken: string;
  let devToken: string;
  let dev2Token: string;

  let projectId: string;
  let taskId: string;
  let task2Id: string;
  let devUserId: string;
  let dev2UserId: string;

  const ADMIN_EMAIL = `admin-tl-${uid()}@test.invalid`;
  const DEV_EMAIL = `dev-tl-${uid()}@test.invalid`;
  const DEV2_EMAIL = `dev2-tl-${uid()}@test.invalid`;
  const PASSWORD = 'TimeLogTestPass1!';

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

    const passwordHash = await bcrypt.hash(PASSWORD, 12);

    // Create admin user
    const admin = await prisma.user.create({
      data: {
        name: 'Admin TL',
        email: ADMIN_EMAIL,
        passwordHash,
        role: UserRole.SUPER_ADMIN,
      },
    });

    // Create dev users
    const dev = await prisma.user.create({
      data: { name: 'Dev TL', email: DEV_EMAIL, passwordHash, role: UserRole.DEVELOPER },
    });
    devUserId = dev.id;

    const dev2 = await prisma.user.create({
      data: { name: 'Dev2 TL', email: DEV2_EMAIL, passwordHash, role: UserRole.DEVELOPER },
    });
    dev2UserId = dev2.id;

    // Create project
    const project = await prisma.project.create({
      data: {
        name: `Test Project TL ${uid()}`,
        description: 'Integration test project',
        worth: 'LOW',
        status: 'ACTIVE',
        leadId: admin.id,
      },
    });
    projectId = project.id;

    // Add both devs as members
    await prisma.projectMember.createMany({
      data: [
        { projectId, userId: devUserId },
        { projectId, userId: dev2UserId },
      ],
    });

    // Create tasks
    const task = await prisma.task.create({
      data: {
        title: 'Test Task TL',
        projectId,
        reporterId: admin.id,
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        position: 1,
      },
    });
    taskId = task.id;

    const task2 = await prisma.task.create({
      data: {
        title: 'Test Task TL 2',
        projectId,
        reporterId: admin.id,
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        position: 2,
      },
    });
    task2Id = task2.id;

    // Login all users
    adminToken = await loginAndGetToken(app, ADMIN_EMAIL, PASSWORD);
    devToken = await loginAndGetToken(app, DEV_EMAIL, PASSWORD);
    dev2Token = await loginAndGetToken(app, DEV2_EMAIL, PASSWORD);
  });

  afterAll(async () => {
    // Clean up: remove created test data
    await prisma.timeEntry.deleteMany({ where: { projectId } });
    await prisma.activeTimer.deleteMany({ where: { userId: { in: [devUserId, dev2UserId] } } });
    await prisma.projectMember.deleteMany({ where: { projectId } });
    await prisma.task.deleteMany({ where: { projectId } });
    await prisma.project.delete({ where: { id: projectId } });
    await prisma.user.deleteMany({ where: { email: { in: [ADMIN_EMAIL, DEV_EMAIL, DEV2_EMAIL] } } });
    await app.close();
  });

  beforeEach(async () => {
    // Clean up active timers and time entries between tests
    await prisma.activeTimer.deleteMany({ where: { userId: { in: [devUserId, dev2UserId] } } });
    await prisma.timeEntry.deleteMany({ where: { userId: { in: [devUserId, dev2UserId] } } });
  });

  // ── Timer lifecycle ──────────────────────────────────────────────────────────

  describe('Timer lifecycle: start → stop → TimeEntry created', () => {
    it('starts a timer and creates a TimeEntry on stop with correct durationMinutes', async () => {
      // Start timer
      const startRes = await request(app.getHttpServer())
        .post('/api/v1/timers/start')
        .set('Authorization', `Bearer ${devToken}`)
        .send({ taskId });

      expect(startRes.status).toBe(201);
      expect(startRes.body.data.taskId).toBe(taskId);
      expect(startRes.body.data.previousTimerStopped).toBe(false);

      // Verify timer is active
      const activeRes = await request(app.getHttpServer())
        .get('/api/v1/timers/active')
        .set('Authorization', `Bearer ${devToken}`);

      expect(activeRes.status).toBe(200);
      expect(activeRes.body.data.taskId).toBe(taskId);
      expect(activeRes.body.data.elapsedMinutes).toBeGreaterThanOrEqual(0);

      // Stop timer
      const stopRes = await request(app.getHttpServer())
        .post('/api/v1/timers/stop')
        .set('Authorization', `Bearer ${devToken}`)
        .send({ description: 'Integration test work', isBillable: true });

      expect(stopRes.status).toBe(200);
      expect(stopRes.body.data.timeEntry).toBeDefined();
      expect(stopRes.body.data.timeEntry.taskId).toBe(taskId);
      expect(stopRes.body.data.timeEntry.durationMinutes).toBeGreaterThanOrEqual(1);
      expect(stopRes.body.data.timeEntry.isManual).toBe(false);
      expect(stopRes.body.data.timeEntry.description).toBe('Integration test work');

      // Verify no active timer
      const noTimerRes = await request(app.getHttpServer())
        .get('/api/v1/timers/active')
        .set('Authorization', `Bearer ${devToken}`);

      expect(noTimerRes.status).toBe(200);
      expect(noTimerRes.body.data).toBeNull();
    });
  });

  // ── Start timer when one already running ─────────────────────────────────────

  describe('Start timer when one already running', () => {
    it('stops first timer, creates entry, then starts new timer', async () => {
      // Start first timer
      const start1Res = await request(app.getHttpServer())
        .post('/api/v1/timers/start')
        .set('Authorization', `Bearer ${devToken}`)
        .send({ taskId });

      expect(start1Res.status).toBe(201);

      // Start second timer (should auto-stop first)
      const start2Res = await request(app.getHttpServer())
        .post('/api/v1/timers/start')
        .set('Authorization', `Bearer ${devToken}`)
        .send({ taskId: task2Id });

      expect(start2Res.status).toBe(201);
      expect(start2Res.body.data.taskId).toBe(task2Id);
      expect(start2Res.body.data.previousTimerStopped).toBe(true);
      expect(start2Res.body.data.previousTimeEntry).toBeDefined();
      expect(start2Res.body.data.previousTimeEntry.taskId).toBe(taskId);

      // Verify new timer is now active for task2
      const activeRes = await request(app.getHttpServer())
        .get('/api/v1/timers/active')
        .set('Authorization', `Bearer ${devToken}`);

      expect(activeRes.body.data.taskId).toBe(task2Id);
    });
  });

  // ── Manual entry overlap rejection ────────────────────────────────────────────

  describe('Manual entry overlap rejection', () => {
    it('rejects overlapping manual entries with 422 TIME_OVERLAP', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create first entry: 09:00–10:00
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T09:00:00.000Z`,
          endTime: `${today}T10:00:00.000Z`,
          isBillable: true,
        });

      expect(createRes.status).toBe(201);

      // Try to create overlapping entry: 09:30–10:30
      const overlapRes = await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T09:30:00.000Z`,
          endTime: `${today}T10:30:00.000Z`,
          isBillable: true,
        });

      expect(overlapRes.status).toBe(422);
    });

    it('allows adjacent (non-overlapping) entries', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create entry: 11:00–12:00
      const first = await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T11:00:00.000Z`,
          endTime: `${today}T12:00:00.000Z`,
          isBillable: true,
        });

      expect(first.status).toBe(201);

      // Create adjacent entry: 12:00–13:00 (no overlap)
      const second = await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T12:00:00.000Z`,
          endTime: `${today}T13:00:00.000Z`,
          isBillable: true,
        });

      expect(second.status).toBe(201);
    });
  });

  // ── Edit lock enforcement ─────────────────────────────────────────────────────

  describe('Edit lock enforcement', () => {
    it('returns 403 ENTRY_LOCKED when editing an entry older than 7 days', async () => {
      // Create an entry dated 8+ days ago directly in DB
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 8);
      oldDate.setHours(0, 0, 0, 0);

      const oldEntry = await prisma.timeEntry.create({
        data: {
          taskId,
          projectId,
          userId: devUserId,
          startTime: new Date(oldDate.getTime() + 9 * 3600000),
          endTime: new Date(oldDate.getTime() + 10 * 3600000),
          durationMinutes: 60,
          date: oldDate,
          isBillable: true,
          isManual: true,
        },
      });

      const patchRes = await request(app.getHttpServer())
        .patch(`/api/v1/time-entries/${oldEntry.id}`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({ description: 'Trying to edit locked entry' });

      expect(patchRes.status).toBe(403);

      // Clean up
      await prisma.timeEntry.delete({ where: { id: oldEntry.id } });
    });

    it('allows editing an entry within 7 days', async () => {
      const today = new Date().toISOString().split('T')[0];

      const createRes = await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T14:00:00.000Z`,
          endTime: `${today}T15:00:00.000Z`,
          isBillable: true,
        });

      expect(createRes.status).toBe(201);
      const entryId = createRes.body.data.id as string;

      const patchRes = await request(app.getHttpServer())
        .patch(`/api/v1/time-entries/${entryId}`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({ description: 'Updated within 7 days' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.description).toBe('Updated within 7 days');
    });
  });

  // ── RBAC: developer cannot view another developer's entries ──────────────────

  describe('RBAC: scoped project time entries', () => {
    it('developer cannot see another developer entries in project time-entries', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Dev1 creates an entry
      await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T07:00:00.000Z`,
          endTime: `${today}T08:00:00.000Z`,
          isBillable: true,
        });

      // Dev2 queries project time entries
      const dev2Res = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/time-entries`)
        .set('Authorization', `Bearer ${dev2Token}`);

      expect(dev2Res.status).toBe(200);

      // Dev2 should only see their own entries (none in this test)
      const entries = dev2Res.body.data as { userId: string }[];
      const otherEntries = entries.filter((e) => e.userId === devUserId);
      expect(otherEntries).toHaveLength(0);
    });

    it('admin can see all developer entries in project time-entries', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Dev1 creates an entry
      await request(app.getHttpServer())
        .post('/api/v1/time-entries')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          taskId,
          date: today,
          startTime: `${today}T06:00:00.000Z`,
          endTime: `${today}T07:00:00.000Z`,
          isBillable: true,
        });

      // Admin queries project time entries
      const adminRes = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/time-entries`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(adminRes.status).toBe(200);

      // Admin should see dev1's entry
      const entries = adminRes.body.data as { userId: string }[];
      const dev1Entries = entries.filter((e) => e.userId === devUserId);
      expect(dev1Entries.length).toBeGreaterThan(0);
    });
  });

  // ── Weekly summary totals ─────────────────────────────────────────────────────

  describe('Weekly summary totals', () => {
    it('returns correct aggregated totals for the week', async () => {
      // Seed 5 entries across the current week
      const monday = new Date();
      const dayOfWeek = monday.getDay();
      const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      monday.setDate(monday.getDate() + diff);
      monday.setHours(0, 0, 0, 0);

      const entriesData = [
        { dayOffset: 0, start: 9, end: 11, billable: true },   // Mon: 120 min billable
        { dayOffset: 1, start: 10, end: 12, billable: true },  // Tue: 120 min billable
        { dayOffset: 2, start: 9, end: 10, billable: false },  // Wed: 60 min non-billable
        { dayOffset: 3, start: 14, end: 16, billable: true },  // Thu: 120 min billable
        { dayOffset: 4, start: 9, end: 10, billable: true },   // Fri: 60 min billable
      ];

      for (const entry of entriesData) {
        const entryDate = new Date(monday);
        entryDate.setDate(monday.getDate() + entry.dayOffset);
        const dateStr = entryDate.toISOString().split('T')[0];

        await prisma.timeEntry.create({
          data: {
            taskId,
            projectId,
            userId: devUserId,
            startTime: new Date(`${dateStr}T0${entry.start}:00:00.000Z`),
            endTime: new Date(`${dateStr}T${entry.end}:00:00.000Z`),
            durationMinutes: (entry.end - entry.start) * 60,
            date: entryDate,
            isBillable: entry.billable,
            isManual: true,
          },
        });
      }

      const weekOfStr = monday.toISOString().split('T')[0];

      const res = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}/time-summary`)
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ weekOf: weekOfStr });

      expect(res.status).toBe(200);

      const summary = res.body.data;
      expect(summary.weekStart).toBeDefined();
      expect(summary.weekEnd).toBeDefined();

      const devMember = summary.members.find(
        (m: { user: { id: string } }) => m.user.id === devUserId,
      );
      expect(devMember).toBeDefined();
      expect(devMember.totalMinutes).toBe(480); // 120+120+60+120+60
      expect(devMember.billableMinutes).toBe(420); // 120+120+120+60
      expect(devMember.nonBillableMinutes).toBe(60);
      expect(devMember.totalHours).toBe('8.00');
    });
  });
});
