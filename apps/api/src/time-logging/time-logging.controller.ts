import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TimeLoggingService } from './time-logging.service';
import { StartTimerDto } from './dto/start-timer.dto';
import { StopTimerDto } from './dto/stop-timer.dto';
import { CreateTimeEntryDto } from './dto/create-time-entry.dto';
import { UpdateTimeEntryDto } from './dto/update-time-entry.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '@prisma/client';

@ApiTags('time-logging')
@ApiBearerAuth()
@Controller()
export class TimeLoggingController {
  constructor(private readonly timeLoggingService: TimeLoggingService) {}

  /**
   * GET /timers/active
   * Returns the caller's active timer or null.
   */
  @Get('timers/active')
  @ApiOperation({ summary: "Get caller's active timer" })
  async getActiveTimer(@CurrentUser() user: User) {
    const data = await this.timeLoggingService.getActiveTimer(user.id);
    return { success: true, data };
  }

  /**
   * POST /timers/start
   * Start a timer against a task (stops any existing timer first).
   */
  @Post('timers/start')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Start a timer against a task' })
  async startTimer(@CurrentUser() user: User, @Body() dto: StartTimerDto) {
    const data = await this.timeLoggingService.startTimer(user.id, dto.taskId);
    return { success: true, data };
  }

  /**
   * POST /timers/stop
   * Stop the caller's active timer and create a time entry.
   */
  @Post('timers/stop')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Stop caller's active timer" })
  async stopTimer(@CurrentUser() user: User, @Body() dto: StopTimerDto) {
    const data = await this.timeLoggingService.stopTimer(user.id, {
      description: dto.description,
      isBillable: dto.isBillable,
    });
    return { success: true, data };
  }

  /**
   * GET /time-entries
   * List own time entries with optional filters.
   */
  @Get('time-entries')
  @ApiOperation({ summary: "List caller's own time entries" })
  async getTimeEntries(
    @CurrentUser() user: User,
    @Query('projectId') projectId?: string,
    @Query('taskId') taskId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('isBillable') isBillable?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const parsedIsBillable =
      isBillable === 'true' ? true : isBillable === 'false' ? false : undefined;

    const result = await this.timeLoggingService.getTimeEntries(user.id, {
      projectId,
      taskId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      isBillable: parsedIsBillable,
      page: parsedPage,
      limit: parsedLimit,
    });

    return {
      success: true,
      data: result.entries,
      pagination: { page: parsedPage, limit: parsedLimit, total: result.total },
    };
  }

  /**
   * POST /time-entries
   * Create a manual time entry.
   */
  @Post('time-entries')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a manual time entry' })
  async createManualEntry(@CurrentUser() user: User, @Body() dto: CreateTimeEntryDto) {
    const data = await this.timeLoggingService.createManualEntry(user.id, {
      taskId: dto.taskId,
      date: new Date(dto.date),
      startTime: new Date(dto.startTime),
      endTime: new Date(dto.endTime),
      description: dto.description,
      isBillable: dto.isBillable,
    });
    return { success: true, data };
  }

  /**
   * PATCH /time-entries/:id
   * Update a time entry (owner only, 7-day lock enforced).
   */
  @Patch('time-entries/:id')
  @ApiOperation({ summary: 'Update a time entry' })
  async updateEntry(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Body() dto: UpdateTimeEntryDto,
  ) {
    const data = await this.timeLoggingService.updateEntry(id, user.id, {
      description: dto.description,
      startTime: dto.startTime ? new Date(dto.startTime) : undefined,
      endTime: dto.endTime ? new Date(dto.endTime) : undefined,
      isBillable: dto.isBillable,
    });
    return { success: true, data };
  }

  /**
   * DELETE /time-entries/:id
   * Soft-archive a time entry (owner only). No permanent deletion.
   */
  @Delete('time-entries/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-archive a time entry (owner only)' })
  async archiveEntry(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    const data = await this.timeLoggingService.archiveEntry(id, user.id);
    return { success: true, data };
  }

  /**
   * GET /projects/:projectId/time-entries
   * Project time entries scoped by role.
   */
  @Get('projects/:projectId/time-entries')
  @ApiOperation({ summary: 'List time entries for a project (role-scoped)' })
  async getProjectTimeEntries(
    @Param('projectId') projectId: string,
    @CurrentUser() user: User,
    @Query('userId') userId?: string,
    @Query('weekOf') weekOf?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('isBillable') isBillable?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const parsedIsBillable =
      isBillable === 'true' ? true : isBillable === 'false' ? false : undefined;

    const result = await this.timeLoggingService.getProjectTimeEntries(
      projectId,
      user.id,
      user.role,
      {
        userId,
        weekOf: weekOf ? new Date(weekOf) : undefined,
        dateFrom: dateFrom ? new Date(dateFrom) : undefined,
        dateTo: dateTo ? new Date(dateTo) : undefined,
        isBillable: parsedIsBillable,
        page: parsedPage,
        limit: parsedLimit,
      },
    );

    return {
      success: true,
      data: result.entries,
      pagination: { page: parsedPage, limit: parsedLimit, total: result.total },
    };
  }

  /**
   * GET /projects/:projectId/time-summary
   * Weekly time summary per developer.
   */
  @Get('projects/:projectId/time-summary')
  @ApiOperation({ summary: 'Get weekly time summary for a project' })
  async getWeeklySummary(
    @Param('projectId') projectId: string,
    @CurrentUser() user: User,
    @Query('weekOf') weekOf?: string,
  ) {
    const data = await this.timeLoggingService.getWeeklySummary(
      projectId,
      user.id,
      user.role,
      weekOf ? new Date(weekOf) : undefined,
    );
    return { success: true, data };
  }
}
