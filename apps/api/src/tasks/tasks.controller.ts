import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { MoveTaskDto } from './dto/move-task.dto';
import { ReorderTaskDto } from './dto/reorder-task.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireRoles } from '../auth/decorators/require-roles.decorator';
import { User, UserRole, TaskPriority } from '@prisma/client';

@ApiTags('tasks')
@ApiBearerAuth()
@Controller()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  /**
   * GET /projects/:projectId/tasks
   * Returns tasks grouped by status. All authenticated (scoped to project access).
   */
  @Get('projects/:projectId/tasks')
  @ApiOperation({ summary: 'Get all tasks for a project grouped by status' })
  async findAll(
    @Param('projectId') projectId: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('priority') priority?: TaskPriority,
    @Query('tags') tags?: string,
    @Query('dueBefore') dueBefore?: string,
    @Query('isArchived') isArchived?: string,
  ) {
    const parsedTags = tags ? tags.split(',').filter(Boolean) : undefined;
    const parsedDueBefore = dueBefore ? new Date(dueBefore) : undefined;
    const parsedIsArchived =
      isArchived === 'true' ? true : isArchived === 'false' ? false : undefined;

    const grouped = await this.tasksService.findAllByProject(projectId, {
      assigneeId,
      priority,
      tags: parsedTags,
      dueBefore: parsedDueBefore,
      isArchived: parsedIsArchived,
    });

    return { success: true, data: grouped };
  }

  /**
   * POST /projects/:projectId/tasks
   * RBAC: SUPER_ADMIN, PROJECT_LEAD, DEVELOPER
   */
  @Post('projects/:projectId/tasks')
  @RequireRoles(UserRole.SUPER_ADMIN, UserRole.PROJECT_LEAD, UserRole.DEVELOPER)
  @ApiOperation({ summary: 'Create a new task in a project' })
  async create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: User,
  ) {
    const task = await this.tasksService.create({
      projectId,
      reporterId: user.id,
      title: dto.title,
      description: dto.description,
      status: dto.status,
      priority: dto.priority,
      assigneeId: dto.assigneeId,
      estimatedHours: dto.estimatedHours,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      tags: dto.tags,
    });
    return { success: true, data: task };
  }

  /**
   * GET /tasks/:id
   * All authenticated — returns full task detail with history + time logged.
   */
  @Get('tasks/:id')
  @ApiOperation({ summary: 'Get a single task with full detail' })
  async findOne(@Param('id') id: string) {
    const task = await this.tasksService.findOne(id);
    return { success: true, data: task };
  }

  /**
   * PATCH /tasks/:id
   * Update metadata only (no status/position).
   * RBAC: SUPER_ADMIN, PROJECT_LEAD, DEVELOPER
   */
  @Patch('tasks/:id')
  @RequireRoles(UserRole.SUPER_ADMIN, UserRole.PROJECT_LEAD, UserRole.DEVELOPER)
  @ApiOperation({ summary: 'Update task metadata' })
  async update(@Param('id') id: string, @Body() dto: UpdateTaskDto) {
    const task = await this.tasksService.update(id, {
      title: dto.title,
      description: dto.description,
      priority: dto.priority,
      assigneeId: dto.assigneeId,
      estimatedHours: dto.estimatedHours,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      tags: dto.tags,
    });
    return { success: true, data: task };
  }

  /**
   * DELETE /tasks/:id
   * Soft-archive. RBAC: SUPER_ADMIN, PROJECT_LEAD only.
   */
  @Delete('tasks/:id')
  @RequireRoles(UserRole.SUPER_ADMIN, UserRole.PROJECT_LEAD)
  @ApiOperation({ summary: 'Archive a task (soft delete)' })
  async archive(@Param('id') id: string) {
    await this.tasksService.archive(id);
    return { success: true, data: { message: 'Task archived.' } };
  }

  /**
   * PATCH /tasks/:id/move
   * Cross-column move (status change + position).
   * RBAC: SUPER_ADMIN, PROJECT_LEAD, DEVELOPER
   */
  @Patch('tasks/:id/move')
  @RequireRoles(UserRole.SUPER_ADMIN, UserRole.PROJECT_LEAD, UserRole.DEVELOPER)
  @ApiOperation({ summary: 'Move task to a different column' })
  async move(
    @Param('id') id: string,
    @Body() dto: MoveTaskDto,
    @CurrentUser() user: User,
  ) {
    const task = await this.tasksService.move(
      id,
      dto.toStatus,
      dto.toPosition,
      user.id,
    );
    return { success: true, data: task };
  }

  /**
   * PATCH /tasks/:id/reorder
   * Same-column reorder (position only).
   * RBAC: SUPER_ADMIN, PROJECT_LEAD, DEVELOPER
   */
  @Patch('tasks/:id/reorder')
  @RequireRoles(UserRole.SUPER_ADMIN, UserRole.PROJECT_LEAD, UserRole.DEVELOPER)
  @ApiOperation({ summary: 'Reorder task within the same column' })
  async reorder(@Param('id') id: string, @Body() dto: ReorderTaskDto) {
    const task = await this.tasksService.reorder(id, dto.toPosition);
    return { success: true, data: task };
  }
}
