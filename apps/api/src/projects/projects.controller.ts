import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { User, UserRole, ProjectStatus, ProjectWorth } from '@prisma/client';
import { ProjectsService } from './projects.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireRoles } from '../auth/decorators/require-roles.decorator';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UploadUrlDto } from './dto/upload-url.dto';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';

@ApiTags('projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List projects scoped by caller role' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ProjectStatus })
  @ApiQuery({ name: 'worth', required: false, enum: ProjectWorth })
  @ApiQuery({ name: 'isArchived', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listProjects(
    @CurrentUser() user: User,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: ProjectStatus,
    @Query('worth') worth?: ProjectWorth,
    @Query('isArchived') isArchivedRaw?: string,
    @Query('search') search?: string,
  ) {
    const cappedLimit = Math.min(limit, 100);
    const isArchived = isArchivedRaw !== undefined ? isArchivedRaw === 'true' : undefined;

    const { projects, total } = await this.projectsService.findAll({
      callerId: user.id,
      callerRole: user.role,
      page,
      limit: cappedLimit,
      status,
      worth,
      isArchived,
      search,
    });

    const data = projects.map((p) => {
      const proj = p as typeof p & { _count?: { members: number } };
      return {
        ...proj,
        memberCount: proj._count?.members ?? 0,
        _count: undefined,
      };
    });

    return { success: true, data, pagination: { page, limit: cappedLimit, total } };
  }

  @Post()
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new project (Super Admin only)' })
  async createProject(@CurrentUser() user: User, @Body() dto: CreateProjectDto) {
    const project = await this.projectsService.create({
      name: dto.name,
      description: dto.description,
      clientName: dto.clientName,
      status: dto.status,
      worth: dto.worth,
      budget: dto.budget,
      price: dto.price,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      projectLeadId: dto.projectLeadId,
      createdById: user.id,
    });
    return { success: true, data: project };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single project with full detail' })
  async getProject(@CurrentUser() user: User, @Param('id') id: string) {
    const project = await this.projectsService.findOne(id, user.id, user.role);
    const totalTimeLoggedMinutes = await this.projectsService.getTotalTimeLogged(id);
    return { success: true, data: { ...project, totalTimeLoggedMinutes } };
  }

  @Patch(':id')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update project fields (Super Admin only)' })
  async updateProject(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    const project = await this.projectsService.update(id, {
      name: dto.name,
      description: dto.description,
      clientName: dto.clientName,
      status: dto.status,
      worth: dto.worth,
      budget: dto.budget,
      price: dto.price,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      projectLeadId: dto.projectLeadId,
    });
    return { success: true, data: project };
  }

  @Delete(':id')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a project (Super Admin only)' })
  async archiveProject(@Param('id') id: string) {
    await this.projectsService.archive(id);
    return { success: true, data: { message: 'Project archived.' } };
  }

  // ── Member endpoints ────────────────────────────────────────────────────────

  @Get(':id/members')
  @ApiOperation({ summary: 'List active project members' })
  async listMembers(@Param('id') id: string) {
    const members = await this.projectsService.getMembers(id);
    const data = members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      avatarUrl: m.user.avatarUrl,
      joinedAt: m.joinedAt,
    }));
    return { success: true, data };
  }

  @Post(':id/members')
  @ApiOperation({ summary: 'Add a member to a project (Super Admin or Project Lead)' })
  async addMember(
    @CurrentUser() user: User,
    @Param('id') projectId: string,
    @Body() dto: AddMemberDto,
  ) {
    // Super Admin always allowed; Project Lead must be lead of this project
    if (user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.PROJECT_LEAD) {
      throw new ForbiddenException('Insufficient role');
    }

    // For PROJECT_LEAD: verify they are lead of this project
    if (user.role === UserRole.PROJECT_LEAD) {
      const members = await this.projectsService.getMembers(projectId);
      const isLead = members.some((m) => m.userId === user.id && m.role === 'LEAD');
      if (!isLead) throw new ForbiddenException('Not a project lead of this project');
    }

    const member = await this.projectsService.addMember(
      projectId,
      dto.userId,
      dto.role ?? 'DEVELOPER',
      user.id,
    );
    return { success: true, data: { userId: member.userId, projectId: member.projectId, role: member.role, joinedAt: member.joinedAt } };
  }

  @Delete(':id/members/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a member from a project (Super Admin or Project Lead)' })
  async removeMember(
    @CurrentUser() user: User,
    @Param('id') projectId: string,
    @Param('userId') userId: string,
  ) {
    if (user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.PROJECT_LEAD) {
      throw new ForbiddenException('Insufficient role');
    }

    if (user.role === UserRole.PROJECT_LEAD) {
      const members = await this.projectsService.getMembers(projectId);
      const isLead = members.some((m) => m.userId === user.id && m.role === 'LEAD');
      if (!isLead) throw new ForbiddenException('Not a project lead of this project');
    }

    await this.projectsService.removeMember(projectId, userId);
    return { success: true, data: { message: 'Member removed from project.' } };
  }

  // ── Document endpoints ──────────────────────────────────────────────────────

  @Get(':id/documents')
  @ApiOperation({ summary: 'List documents attached to a project' })
  async listDocuments(@CurrentUser() user: User, @Param('id') projectId: string) {
    // Ensure caller has access to the project
    await this.projectsService.findOne(projectId, user.id, user.role);
    const documents = await this.projectsService.getDocuments(projectId);
    return { success: true, data: documents };
  }

  @Post(':id/documents/upload-url')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Generate a presigned S3 URL for document upload' })
  async getDocumentUploadUrl(
    @CurrentUser() user: User,
    @Param('id') projectId: string,
    @Body() dto: UploadUrlDto,
  ) {
    const result = await this.projectsService.generateUploadUrl(projectId, user.id, {
      fileName: dto.fileName,
      contentType: dto.contentType,
      fileSize: dto.fileSize,
    });
    return { success: true, data: result };
  }

  @Post(':id/documents/confirm')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Confirm a document upload and persist the record' })
  async confirmDocumentUpload(@Param('id') _projectId: string, @Body() dto: ConfirmUploadDto) {
    const document = await this.projectsService.confirmUpload(dto.documentId, dto.name);
    return { success: true, data: document };
  }

  @Delete(':id/documents/:documentId')
  @RequireRoles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a project document' })
  async deleteDocument(@Param('id') _projectId: string, @Param('documentId') documentId: string) {
    await this.projectsService.deleteDocument(documentId);
    return { success: true, data: { message: 'Document deleted.' } };
  }
}
