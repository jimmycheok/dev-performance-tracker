import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../src/auth/auth.service';

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockPrisma = {
  refreshToken: {
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
  },
  passwordResetToken: {
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
};

const mockUsersService = {
  findByEmail: vi.fn(),
  findById: vi.fn(),
  updatePassword: vi.fn(),
};

const mockJwtService = {
  sign: vi.fn().mockReturnValue('mock-jwt-token'),
};

const mockConfigService = {
  get: vi.fn((key: string) => {
    const config: Record<string, string> = {
      JWT_SECRET: 'test-jwt-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      FRONTEND_URL: 'http://localhost:3000',
    };
    return config[key];
  }),
};

const mockEmailService = {
  sendEmail: vi.fn().mockResolvedValue(undefined),
};

vi.mock('bcrypt', () => ({
  default: {
    compare: vi.fn(),
    hash: vi.fn().mockResolvedValue('hashed-value'),
  },
  compare: vi.fn(),
  hash: vi.fn().mockResolvedValue('hashed-value'),
}));

vi.mock('crypto', () => ({
  randomBytes: vi.fn().mockReturnValue({ toString: () => 'random-token-hex' }),
  randomUUID: vi.fn().mockReturnValue('mock-uuid-1234'),
}));

// ── Helper: build service ──────────────────────────────────────────────────
function buildService() {
  return new AuthService(
    mockJwtService as never,
    mockConfigService as never,
    mockPrisma as never,
    mockUsersService as never,
    mockEmailService as never,
  );
}

const fakeUser = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@appbaystudio.com',
  passwordHash: '$2b$12$hashed',
  role: 'DEVELOPER' as const,
  isActive: true,
  avatarUrl: null,
  githubUsername: null,
  githubAccessToken: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ── Tests ──────────────────────────────────────────────────────────────────
describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 'mock-uuid-1234' });
  });

  // ── login ────────────────────────────────────────────────────────────────
  describe('login()', () => {
    it('returns tokens and user when credentials are valid', async () => {
      const bcrypt = await import('bcrypt');
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      mockUsersService.findByEmail.mockResolvedValue(fakeUser);

      const service = buildService();
      const result = await service.login(fakeUser.email, 'correct-password');

      expect(result.tokens.accessToken).toBe('mock-jwt-token');
      expect(result.user.id).toBe(fakeUser.id);
      expect(mockPrisma.refreshToken.create).toHaveBeenCalledOnce();
    });

    it('throws UnauthorizedException when user not found', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const service = buildService();
      await expect(service.login('unknown@appbaystudio.com', 'any')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is wrong', async () => {
      const bcrypt = await import('bcrypt');
      vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
      mockUsersService.findByEmail.mockResolvedValue(fakeUser);

      const service = buildService();
      await expect(service.login(fakeUser.email, 'wrong-password')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when user is inactive', async () => {
      mockUsersService.findByEmail.mockResolvedValue({ ...fakeUser, isActive: false });

      const service = buildService();
      await expect(service.login(fakeUser.email, 'any')).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── refresh ───────────────────────────────────────────────────────────────
  describe('refresh()', () => {
    it('revokes old token and returns new token pair', async () => {
      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockUsersService.findById.mockResolvedValue(fakeUser);

      const service = buildService();
      const result = await service.refresh('user-1', 'token-id-1');

      expect(mockPrisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'token-id-1' },
        data: { isRevoked: true, rotatedAt: expect.any(Date) },
      });
      expect(result.accessToken).toBe('mock-jwt-token');
    });

    it('throws UnauthorizedException when user is inactive at refresh time', async () => {
      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockUsersService.findById.mockResolvedValue({ ...fakeUser, isActive: false });

      const service = buildService();
      await expect(service.refresh('user-1', 'token-id-1')).rejects.toThrow(UnauthorizedException);
    });
  });

  // ── logout ────────────────────────────────────────────────────────────────
  describe('logout()', () => {
    it('revokes all refresh tokens for the user', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 2 });

      const service = buildService();
      await service.logout('user-1');

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRevoked: false },
        data: { isRevoked: true },
      });
    });
  });

  // ── requestPasswordReset ─────────────────────────────────────────────────
  describe('requestPasswordReset()', () => {
    it('creates a reset token and sends an email', async () => {
      mockUsersService.findByEmail.mockResolvedValue(fakeUser);
      mockPrisma.passwordResetToken.create.mockResolvedValue({ id: 'prt-1' });

      const service = buildService();
      await service.requestPasswordReset(fakeUser.email);

      expect(mockPrisma.passwordResetToken.create).toHaveBeenCalledOnce();
      expect(mockEmailService.sendEmail).toHaveBeenCalledOnce();
    });

    it('does not throw when email is not found (security: no disclosure)', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const service = buildService();
      await expect(service.requestPasswordReset('nobody@appbaystudio.com')).resolves.toBeUndefined();
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
    });
  });

  // ── resetPassword ─────────────────────────────────────────────────────────
  describe('resetPassword()', () => {
    it('updates password and revokes sessions when token is valid', async () => {
      const bcrypt = await import('bcrypt');
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      const futureDate = new Date(Date.now() + 60_000);
      mockPrisma.passwordResetToken.findMany.mockResolvedValue([
        { id: 'prt-1', userId: 'user-1', tokenHash: 'hashed', isUsed: false, expiresAt: futureDate, createdAt: new Date() },
      ]);
      mockPrisma.passwordResetToken.update.mockResolvedValue({});
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });
      mockUsersService.updatePassword.mockResolvedValue(undefined);

      const service = buildService();
      await service.resetPassword('valid-token', 'newPass123');

      expect(mockPrisma.passwordResetToken.update).toHaveBeenCalledWith({
        where: { id: 'prt-1' },
        data: { isUsed: true },
      });
      expect(mockUsersService.updatePassword).toHaveBeenCalledWith('user-1', 'newPass123');
    });

    it('throws UnauthorizedException when token is invalid', async () => {
      const bcrypt = await import('bcrypt');
      vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
      mockPrisma.passwordResetToken.findMany.mockResolvedValue([
        { id: 'prt-1', userId: 'user-1', tokenHash: 'hashed', isUsed: false, expiresAt: new Date(Date.now() + 60_000), createdAt: new Date() },
      ]);

      const service = buildService();
      await expect(service.resetPassword('wrong-token', 'newPass123')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when token has no matching unexpired records', async () => {
      mockPrisma.passwordResetToken.findMany.mockResolvedValue([]);

      const service = buildService();
      await expect(service.resetPassword('expired-token', 'newPass123')).rejects.toThrow(UnauthorizedException);
    });
  });
});
