import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ParseBoolPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { UserRole, User } from '@prisma/client';
import * as React from 'react';
import { UsersService } from './users.service';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireRoles } from '../auth/decorators/require-roles.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { InvitationEmail } from '../email/templates/invitation';

type SafeUser = Omit<User, 'passwordHash'>;

function stripPasswordHash(user: User): SafeUser {
  const { passwordHash: _ph, ...safe } = user;
  return safe;
}

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly storageService: StorageService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  // ── /users/me routes (must come before /:id) ──────────────────────────────

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  async getMe(@CurrentUser() user: User): Promise<SafeUser> {
    return stripPasswordHash(user);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile (name, avatar)' })
  async updateMe(@CurrentUser() user: User, @Body() dto: UpdateProfileDto): Promise<SafeUser> {
    const updated = await this.usersService.update(user.id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
    });
    return stripPasswordHash(updated);
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change current user password' })
  async changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    await this.usersService.changePassword(user.id, dto.currentPassword, dto.newPassword);
    return { success: true, data: { message: 'Password changed successfully.' } };
  }

  @Post('me/avatar')
  @ApiOperation({ summary: 'Get presigned S3 URL for avatar upload' })
  async getAvatarUploadUrl(@CurrentUser() user: User) {
    const key = `avatars/${user.id}/${Date.now()}.jpg`;
    const uploadUrl = await this.storageService.getUploadUrl(
      key,
      'image/jpeg',
      5 * 1024 * 1024, // 5 MB max
    );
    return { success: true, data: { uploadUrl, key } };
  }

  // ── Admin routes — all require SUPER_ADMIN ─────────────────────────────────

  @Get()
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List all users (paginated, filterable)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'role', required: false, enum: UserRole })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listUsers(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('role') role?: UserRole,
    @Query('isActive') isActiveRaw?: string,
    @Query('search') search?: string,
  ) {
    const cappedLimit = Math.min(limit, 100);
    const isActive = isActiveRaw !== undefined ? isActiveRaw === 'true' : undefined;

    const { users, total } = await this.usersService.findAll({
      page,
      limit: cappedLimit,
      role,
      isActive,
      search,
    });

    return {
      success: true,
      data: users.map(stripPasswordHash),
      pagination: { page, limit: cappedLimit, total },
    };
  }

  @Post()
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new user and send invitation email' })
  async createUser(@CurrentUser() admin: User, @Body() dto: CreateUserDto) {
    const { user, rawInvitationToken } = await this.usersService.createAdmin({
      name: dto.name,
      email: dto.email,
      role: dto.role,
    });

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const invitationUrl = `${frontendUrl}/reset-password?token=${rawInvitationToken}`;

    let emailDeliveryFailed = false;
    try {
      await this.emailService.sendEmail(
        user.email,
        'You\'ve been invited to Developer Performance Tracker',
        React.createElement(InvitationEmail, {
          name: user.name,
          inviterName: admin.name,
          invitationUrl,
        }),
      );
    } catch {
      emailDeliveryFailed = true;
    }

    return {
      success: true,
      data: { ...stripPasswordHash(user), emailDeliveryFailed },
    };
  }

  @Get(':id')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a single user by ID' })
  async getUser(@Param('id') id: string) {
    const user = await this.usersService.findByIdAdmin(id);
    return { success: true, data: stripPasswordHash(user) };
  }

  @Patch(':id')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update user name or role' })
  async updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    const user = await this.usersService.updateAdmin(id, {
      name: dto.name,
      role: dto.role,
    });
    return { success: true, data: stripPasswordHash(user) };
  }

  @Patch(':id/status')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Activate or deactivate a user' })
  async updateUserStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto) {
    const user = await this.usersService.setActiveStatus(id, dto.isActive);
    return { success: true, data: stripPasswordHash(user) };
  }

  @Post(':id/resend-invitation')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend invitation email to a user' })
  async resendInvitation(@Param('id') id: string, @CurrentUser() admin: User) {
    const user = await this.usersService.findByIdAdmin(id);

    // Invalidate old tokens and create a new one
    await this.usersService.invalidateInvitationTokens(id);
    const rawToken = await this.usersService.createInvitationToken(id);

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const invitationUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    await this.emailService.sendEmail(
      user.email,
      'Your invitation to Developer Performance Tracker',
      React.createElement(InvitationEmail, {
        name: user.name,
        inviterName: admin.name,
        invitationUrl,
      }),
    );

    return { success: true, data: { message: 'Invitation resent.' } };
  }
}
