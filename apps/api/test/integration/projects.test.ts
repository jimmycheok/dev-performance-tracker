/**
 * Projects integration tests.
 *
 * Runs against a real PostgreSQL database. Set DATABASE_URL to a test DB.
 * Run: DATABASE_URL=<test-db-url> pnpm test --reporter=verbose
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

// ── Helper to login and get access token ──────────────────────────────────────
async function loginAndGetToken(
  app: INestApplication,
  email: string,
  password: string,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password });
  return (res.body as { data: { accessToken: string } }).data.accessToken;
}

describe('Projects Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  // Test user IDs
  let adminId: string;
  let developerId: string;
  let projectId: string;

  const ADMIN_EMAIL = `admin-proj-test-${Date.now()}@test.invalid`;
  const ADMIN_PASS = 'AdminPass1!';
  const DEV_EMAIL = `dev-proj-test-${Date.now()}@test.invalid`;
  const DEV_PASS = 'DevPass1!';

  let adminToken: string;
  let devToken: string;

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

    // Create test admin
    const adminHash = await bcrypt.hash(ADMIN_PASS, 12);
    const admin = await prisma.user.create({
      data: { name: 'Test Admin', email: ADMIN_EMAIL, passwordHash: adminHash, role: 'SUPER_ADMIN' },
    });
    adminId = admin.id;

    // Create test developer
    const devHash = await bcrypt.hash(DEV_PASS, 12);
    const dev = await prisma.user.create({
      data: { name: 'Test Developer', email: DEV_EMAIL, passwordHash: devHash, role: 'DEVELOPER' },
    });
    developerId = dev.id;

    // Get tokens
    adminToken = await loginAndGetToken(app, ADMIN_EMAIL, ADMIN_PASS);
    devToken = await loginAndGetToken(app, DEV_EMAIL, DEV_PASS);
  });

  afterAll(async () => {
    // Cleanup in reverse dependency order
    if (projectId) {
      await prisma.projectMember.deleteMany({ where: { projectId } });
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    await prisma.refreshToken.deleteMany({ where: { userId: { in: [adminId, developerId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [adminId, developerId] } } });
    await app.close();
  });

  // ── T1: Super Admin can create a project ─────────────────────────────────────
  it('POST /projects (SUPER_ADMIN) → 201', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Project Alpha', worth: 'HIGH' })
      .expect(201);

    const body = res.body as { data: { id: string; name: string; worth: string } };
    expect(body.data).toMatchObject({ name: 'Test Project Alpha', worth: 'HIGH' });
    projectId = body.data.id;
    expect(projectId).toBeTruthy();
  });

  // ── T2: Developer cannot create a project ────────────────────────────────────
  it('POST /projects (DEVELOPER) → 403', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'Unauthorized Project', worth: 'LOW' })
      .expect(403);
  });

  // ── T3: Developer cannot access project (not a member) ───────────────────────
  it('GET /projects/:id (DEVELOPER, not member) → 404', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(404);
  });

  // ── T4: Admin can fetch project ───────────────────────────────────────────────
  it('GET /projects/:id (SUPER_ADMIN) → 200', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = res.body as { data: { id: string; name: string } };
    expect(body.data.id).toBe(projectId);
    expect(body.data.name).toBe('Test Project Alpha');
  });

  // ── T5: Status transition PLANNING → COMPLETED = 422 ─────────────────────────
  it('PATCH /projects/:id status PLANNING → COMPLETED → 422 INVALID_STATUS_TRANSITION', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'COMPLETED' })
      .expect(422);

    expect(JSON.stringify(res.body)).toContain('INVALID_STATUS_TRANSITION');
  });

  // ── T6: Status transition PLANNING → ACTIVE = 200 ────────────────────────────
  it('PATCH /projects/:id status PLANNING → ACTIVE → 200', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' })
      .expect(200);

    const body = res.body as { data: { status: string } };
    expect(body.data.status).toBe('ACTIVE');
  });

  // ── T7: Add member lifecycle ──────────────────────────────────────────────────
  it('POST /projects/:id/members → adds developer member', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: developerId, role: 'DEVELOPER' })
      .expect(201);

    const body = res.body as { data: { userId: string; role: string } };
    expect(body.data.userId).toBe(developerId);
    expect(body.data.role).toBe('DEVELOPER');
  });

  // ── T8: Developer can now GET the project ────────────────────────────────────
  it('GET /projects/:id (DEVELOPER, member) → 200', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(200);

    const body = res.body as { data: { id: string } };
    expect(body.data.id).toBe(projectId);
  });

  // ── T9: Cannot add duplicate member ─────────────────────────────────────────
  it('POST /projects/:id/members (duplicate) → 422', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: developerId, role: 'DEVELOPER' })
      .expect(422);

    expect(JSON.stringify(res.body)).toContain('ALREADY_MEMBER');
  });

  // ── T10: Remove member ────────────────────────────────────────────────────────
  it('DELETE /projects/:id/members/:userId → removes member', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${projectId}/members/${developerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  // ── T11: Developer cannot access project after removal ───────────────────────
  it('GET /projects/:id (DEVELOPER, removed) → 404', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(404);
  });

  // ── T12: Archive project removes it from list ─────────────────────────────────
  it('DELETE /projects/:id (archive) → project no longer in GET /projects', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = listRes.body as { data: Array<{ id: string }> };
    const ids = body.data.map((p) => p.id);
    expect(ids).not.toContain(projectId);
  });
});
