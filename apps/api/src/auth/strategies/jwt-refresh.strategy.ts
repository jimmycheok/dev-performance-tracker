import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

const INACTIVITY_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours per FR-006

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([(req: Request) => req?.cookies?.['refreshToken'] ?? null]),
      secretOrKey: configService.get<string>('JWT_REFRESH_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(_req: Request, payload: { sub: string; jti: string }) {
    if (!payload.jti) {
      throw new UnauthorizedException('Invalid refresh token format');
    }

    const token = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
    });

    if (!token || token.isRevoked || token.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (token.userId !== payload.sub) {
      throw new UnauthorizedException('Token user mismatch');
    }

    if (Date.now() - token.issuedAt.getTime() > INACTIVITY_TIMEOUT_MS) {
      await this.prisma.refreshToken.update({
        where: { id: token.id },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('Session expired due to inactivity. Please log in again.');
    }

    return { userId: payload.sub, tokenId: token.id };
  }
}
