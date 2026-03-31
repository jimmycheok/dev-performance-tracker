/**
 * Auth integration tests.
 *
 * These tests run against a real PostgreSQL database. Set DATABASE_URL to a
 * dedicated test database before running (e.g. dpt_test).
 *
 * Run: DATABASE_URL=<test-db-url> pnpm test --reporter=verbose
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

const TEST_USER = {
  email: `integration-test-${Date.now()}@test.invalid`,
  password: 'IntegrationPass1!',
  name: 'Integration Test User',
};

describe('Auth Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let createdUserId: string;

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

    // Create a test user directly in the DB
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash(TEST_USER.password, 12);
    const user = await prisma.user.create({
      data: { name: TEST_USER.name, email: TEST_USER.email, passwordHash, role: 'DEVELOPER' },
    });
    createdUserId = user.id;
  });

  afterAll(async () => {
    // Clean up test user and all related records
    if (createdUserId) {
      await prisma.refreshToken.deleteMany({ where: { userId: createdUserId } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: createdUserId } });
      await prisma.user.delete({ where: { id: createdUserId } });
    }
    await app.close();
  });

  // ── Login ────────────────────────────────────────────────────────────────
  describe('POST /api/v1/auth/login', () => {
    it('returns 200 with accessToken and sets refreshToken cookie on valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe(TEST_USER.email);
      expect(res.headers['set-cookie']).toBeDefined();
      const cookies: string[] = Array.isArray(res.headers['set-cookie'])
        ? res.headers['set-cookie']
        : [res.headers['set-cookie'] as string];
      expect(cookies.some((c: string) => c.startsWith('refreshToken='))).toBe(true);
    });

    it('returns 401 with wrong password', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_USER.email, password: 'wrongpassword' });

      expect(res.status).toBe(401);
    });

    it('returns 401 when user does not exist', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@test.invalid', password: 'anything' });

      expect(res.status).toBe(401);
    });
  });

  // ── Refresh + Logout flow ────────────────────────────────────────────────
  describe('Full login → refresh → logout flow', () => {
    it('completes full token lifecycle', async () => {
      // 1. Login
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password });
      expect(loginRes.status).toBe(200);

      const accessToken: string = loginRes.body.data.accessToken;
      const cookies: string[] = Array.isArray(loginRes.headers['set-cookie'])
        ? loginRes.headers['set-cookie']
        : [loginRes.headers['set-cookie'] as string];
      const refreshCookie = cookies.find((c: string) => c.startsWith('refreshToken=')) ?? '';

      // 2. Refresh
      const refreshRes = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie);
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeDefined();
      expect(refreshRes.body.data.accessToken).not.toBe(accessToken);

      const newAccessToken: string = refreshRes.body.data.accessToken;

      // 3. Protected endpoint works with new token
      const meRes = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${newAccessToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.email).toBe(TEST_USER.email);

      // 4. Logout
      const logoutRes = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${newAccessToken}`);
      expect(logoutRes.status).toBe(200);

      // 5. Old refresh cookie should be rejected after logout
      const afterLogoutRes = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie);
      expect(afterLogoutRes.status).toBe(401);
    });
  });

  // ── Password reset ────────────────────────────────────────────────────────
  describe('Password reset token lifecycle', () => {
    it('returns 200 from forgot-password even for unknown email', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'nobody@test.invalid' });

      expect(res.status).toBe(200);
    });

    it('creates a reset token in the DB on forgot-password', async () => {
      const before = await prisma.passwordResetToken.count({ where: { userId: createdUserId } });

      await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: TEST_USER.email });

      const after = await prisma.passwordResetToken.count({ where: { userId: createdUserId } });
      expect(after).toBe(before + 1);
    });

    it('rejects expired/invalid reset tokens with 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({ token: 'totally-invalid-token', newPassword: 'NewPassword1!' });

      expect(res.status).toBe(401);
    });
  });

  // ── Unauthenticated access ────────────────────────────────────────────────
  describe('JWT guard', () => {
    it('blocks unauthenticated requests to protected endpoints with 401', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/users/me');
      expect(res.status).toBe(401);
    });

    it('allows access with valid bearer token', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password });
      const token: string = loginRes.body.data.accessToken;

      const res = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });
  });
});
