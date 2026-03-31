/**
 * Users integration tests.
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

describe('Users Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const ADMIN_EMAIL = `admin-users-test-${Date.now()}@test.invalid`;
  const ADMIN_PASS = 'AdminUsers1!';
  const DEV_EMAIL = `dev-users-test-${Date.now()}@test.invalid`;
  const DEV_PASS = 'DevUsers1!';

  let adminId: string;
  let devId: string;
  let adminToken: string;
  let devToken: string;

  // Track created users to cleanup
  const createdUserIds: string[] = [];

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

    // Create admin
    const adminHash = await bcrypt.hash(ADMIN_PASS, 12);
    const admin = await prisma.user.create({
      data: {
        name: 'Test Admin Users',
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: 'SUPER_ADMIN',
      },
    });
    adminId = admin.id;

    // Create developer
    const devHash = await bcrypt.hash(DEV_PASS, 12);
    const dev = await prisma.user.create({
      data: {
        name: 'Test Developer Users',
        email: DEV_EMAIL,
        passwordHash: devHash,
        role: 'DEVELOPER',
      },
    });
    devId = dev.id;

    adminToken = await loginAndGetToken(app, ADMIN_EMAIL, ADMIN_PASS);
    devToken = await loginAndGetToken(app, DEV_EMAIL, DEV_PASS);
  });

  afterAll(async () => {
    const allIds = [...createdUserIds, adminId, devId].filter(Boolean);
    for (const id of allIds) {
      await prisma.passwordResetToken.deleteMany({ where: { userId: id } });
      await prisma.refreshToken.deleteMany({ where: { userId: id } });
    }
    await prisma.user.deleteMany({ where: { id: { in: allIds } } });
    await app.close();
  });

  // ── T1: GET /users (Developer) → 403 Forbidden ───────────────────────────────
  it('GET /users (DEVELOPER) → 403', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${devToken}`)
      .expect(403);
  });

  // ── T2: POST /users (SUPER_ADMIN) → creates user + PasswordResetToken ────────
  it('POST /users (SUPER_ADMIN) → 201, creates user + PasswordResetToken', async () => {
    const newEmail = `new-user-${Date.now()}@test.invalid`;

    const res = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'New Invited User', email: newEmail, role: 'DEVELOPER' })
      .expect(201);

    const body = res.body as { data: { id: string; email: string; role: string } };
    expect(body.data.email).toBe(newEmail);
    expect(body.data.role).toBe('DEVELOPER');

    const createdId = body.data.id;
    createdUserIds.push(createdId);

    // Verify PasswordResetToken was created
    const tokens = await prisma.passwordResetToken.findMany({
      where: { userId: createdId, isUsed: false },
    });
    expect(tokens.length).toBeGreaterThan(0);
    expect(new Date(tokens[0].expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  // ── T3: POST /users (DEVELOPER) → 403 Forbidden ──────────────────────────────
  it('POST /users (DEVELOPER) → 403', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'Unauthorized', email: 'unauth@test.invalid', role: 'DEVELOPER' })
      .expect(403);
  });

  // ── T4: POST /users with duplicate email → 409 ───────────────────────────────
  it('POST /users duplicate email → 409', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicate', email: ADMIN_EMAIL, role: 'DEVELOPER' })
      .expect(409);

    expect(JSON.stringify(res.body)).toContain('EMAIL_TAKEN');
  });

  // ── T5: GET /users?search=<name> → returns matching users ────────────────────
  it('GET /users?search → returns matching results', async () => {
    const uniqueName = `UniqueName${Date.now()}`;
    const searchEmail = `search-test-${Date.now()}@test.invalid`;

    // Create a user with a unique name
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: uniqueName, email: searchEmail, role: 'DEVELOPER' });

    createdUserIds.push((createRes.body as { data: { id: string } }).data.id);

    // Search for them
    const res = await request(app.getHttpServer())
      .get(`/api/v1/users?search=${uniqueName}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = res.body as { data: Array<{ name: string }> };
    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data.every((u) => u.name.includes(uniqueName))).toBe(true);
  });

  // ── T6: PATCH /users/:id/status (deactivate) → isActive=false + tokens revoked
  it('PATCH /users/:id/status (deactivate) → isActive=false, refresh tokens revoked', async () => {
    // Create a fresh user and log them in to get a refresh token
    const targetEmail = `deactivate-test-${Date.now()}@test.invalid`;
    const targetPass = 'TargetPass1!';
    const targetHash = await bcrypt.hash(targetPass, 12);
    const targetUser = await prisma.user.create({
      data: {
        name: 'Target Deactivate',
        email: targetEmail,
        passwordHash: targetHash,
        role: 'DEVELOPER',
      },
    });
    createdUserIds.push(targetUser.id);

    // Login to create a RefreshToken record
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: targetEmail, password: targetPass });

    // Verify refresh token exists
    const tokensBefore = await prisma.refreshToken.findMany({
      where: { userId: targetUser.id, isRevoked: false },
    });
    expect(tokensBefore.length).toBeGreaterThan(0);

    // Deactivate
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/users/${targetUser.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    const body = res.body as { data: { isActive: boolean } };
    expect(body.data.isActive).toBe(false);

    // Verify all refresh tokens revoked
    const tokensAfter = await prisma.refreshToken.findMany({
      where: { userId: targetUser.id, isRevoked: false },
    });
    expect(tokensAfter.length).toBe(0);
  });

  // ── T7: POST /users/:id/resend-invitation → new token, old invalidated ────────
  it('POST /users/:id/resend-invitation → new PasswordResetToken, old invalidated', async () => {
    const inviteEmail = `resend-test-${Date.now()}@test.invalid`;

    // Create user via API (creates a token)
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Resend Test', email: inviteEmail, role: 'DEVELOPER' });

    const newUserId = (createRes.body as { data: { id: string } }).data.id;
    createdUserIds.push(newUserId);

    // Get the original token
    const tokensBefore = await prisma.passwordResetToken.findMany({
      where: { userId: newUserId, isUsed: false },
    });
    expect(tokensBefore.length).toBe(1);
    const originalTokenId = tokensBefore[0].id;

    // Resend invitation
    await request(app.getHttpServer())
      .post(`/api/v1/users/${newUserId}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Old token should now be used/invalidated
    const oldToken = await prisma.passwordResetToken.findUnique({
      where: { id: originalTokenId },
    });
    expect(oldToken?.isUsed).toBe(true);

    // New token should exist
    const tokensAfter = await prisma.passwordResetToken.findMany({
      where: { userId: newUserId, isUsed: false },
    });
    expect(tokensAfter.length).toBe(1);
    expect(tokensAfter[0].id).not.toBe(originalTokenId);
  });

  // ── T8: GET /users (SUPER_ADMIN) → 200 with pagination ───────────────────────
  it('GET /users (SUPER_ADMIN) → 200 with pagination data', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/users?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = res.body as { data: unknown[]; pagination: { page: number; limit: number; total: number } };
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.pagination).toMatchObject({ page: 1, limit: 10 });
    expect(typeof body.pagination.total).toBe('number');
  });

  // ── T9: GET /users/:id (SUPER_ADMIN) → single user without passwordHash ──────
  it('GET /users/:id (SUPER_ADMIN) → user without passwordHash', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/users/${devId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const body = res.body as { data: Record<string, unknown> };
    expect(body.data.id).toBe(devId);
    expect(body.data.passwordHash).toBeUndefined();
  });
});
