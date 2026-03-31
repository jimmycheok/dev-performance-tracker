import { Injectable, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import { User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'crypto';
import * as React from 'react';
import { PasswordResetEmail } from '../email/templates/password-reset';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  accessToken: string;
  user: Pick<User, 'id' | 'name' | 'email' | 'role'>;
}

@Injectable()
export class AuthService {
  private readonly accessTokenTtl = '15m';
  private readonly refreshTokenTtl = '7d';
  private readonly refreshTokenTtlMs = 7 * 24 * 60 * 60 * 1000; // 7 days
  private readonly resetTokenTtlMs = 24 * 60 * 60 * 1000; // 24 hours

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly emailService: EmailService,
  ) {}

  async login(email: string, password: string): Promise<{ tokens: TokenPair; user: Pick<User, 'id' | 'name' | 'email' | 'role'> }> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateAndStoreTokens(user.id, user.email, user.role);

    return {
      tokens,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  async refresh(userId: string, tokenId: string): Promise<TokenPair> {
    // Revoke the used refresh token
    await this.prisma.refreshToken.update({
      where: { id: tokenId },
      data: { isRevoked: true, rotatedAt: new Date() },
    });

    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return this.generateAndStoreTokens(user.id, user.email, user.role);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async requestPasswordReset(email: string): Promise<void> {
    // Always return success even if email not found (security)
    const user = await this.usersService.findByEmail(email);
    if (!user) return;

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 12);
    const expiresAt = new Date(Date.now() + this.resetTokenTtlMs);

    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    await this.emailService.sendEmail(
      user.email,
      'Reset your DPT password',
      React.createElement(PasswordResetEmail, { name: user.name, resetUrl }),
    );
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const allTokens = await this.prisma.passwordResetToken.findMany({
      where: { isUsed: false, expiresAt: { gt: new Date() } },
    });

    let matchedToken: (typeof allTokens)[number] | null = null;
    for (const t of allTokens) {
      const isValid = await bcrypt.compare(token, t.tokenHash);
      if (isValid) {
        matchedToken = t;
        break;
      }
    }

    if (!matchedToken) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    // Mark token used
    await this.prisma.passwordResetToken.update({
      where: { id: matchedToken.id },
      data: { isUsed: true },
    });

    // Update password
    await this.usersService.updatePassword(matchedToken.userId, newPassword);

    // Revoke all sessions
    await this.logout(matchedToken.userId);
  }

  private async generateAndStoreTokens(userId: string, email: string, role: string): Promise<TokenPair> {
    const accessToken = this.jwtService.sign(
      { sub: userId, email, role },
      {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.accessTokenTtl,
      },
    );

    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + this.refreshTokenTtlMs);

    await this.prisma.refreshToken.create({
      data: {
        id: tokenId,
        userId,
        tokenHash: tokenId,
        expiresAt,
      },
    });

    const refreshToken = this.jwtService.sign(
      { sub: userId, jti: tokenId },
      {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.refreshTokenTtl,
      },
    );

    return { accessToken, refreshToken };
  }
}
