import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { Project, ProjectStatus, ProjectWorth, UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';

const STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  PLANNING: [ProjectStatus.ACTIVE, ProjectStatus.CANCELLED],
  ACTIVE: [ProjectStatus.ON_HOLD, ProjectStatus.COMPLETED, ProjectStatus.CANCELLED],
  ON_HOLD: [ProjectStatus.ACTIVE, ProjectStatus.CANCELLED],
  COMPLETED: [],
  CANCELLED: [],
};

const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
];

const MAX_DOCUMENT_SIZE = 52_428_800; // 50 MB

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async create(data: {
    name: string;
    description?: string;
    clientName?: string;
    status?: ProjectStatus;
    worth: ProjectWorth;
    budget?: number;
    price?: number;
    startDate?: Date;
    endDate?: Date;
    projectLeadId?: string;
    createdById: string;
  }): Promise<Project> {
    return this.prisma.project.create({ data: { ...data } });
  }

  async findAll(params: {
    callerId: string;
    callerRole: UserRole;
    page: number;
    limit: number;
    status?: ProjectStatus;
    worth?: ProjectWorth;
    isArchived?: boolean;
    search?: string;
  }) {
    const { callerId, callerRole, page, limit, status, worth, isArchived, search } = params;
    const skip = (page - 1) * limit;

    let scopeWhere = {};
    if (callerRole !== UserRole.SUPER_ADMIN) {
      scopeWhere = {
        members: { some: { userId: callerId, removedAt: null } },
      };
    }

    const where = {
      ...scopeWhere,
      isArchived: isArchived ?? false,
      ...(status && { status }),
      ...(worth && { worth }),
      ...(search && { name: { contains: search, mode: 'insensitive' as const } }),
    };

    const [projects, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip,
        take: limit,
        include: {
          projectLead: { select: { id: true, name: true, avatarUrl: true } },
          _count: { select: { members: { where: { removedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.project.count({ where }),
    ]);

    return { projects, total };
  }

  async findOne(id: string, callerId: string, callerRole: UserRole): Promise<Project> {
    const project = await this.prisma.project.findFirst({
      where: {
        id,
        isArchived: false,
        ...(callerRole !== UserRole.SUPER_ADMIN && {
          members: { some: { userId: callerId, removedAt: null } },
        }),
      },
      include: {
        projectLead: { select: { id: true, name: true, avatarUrl: true } },
        members: {
          where: { removedAt: null },
          include: { user: { select: { id: true, name: true, email: true, role: true, avatarUrl: true } } },
        },
        _count: { select: { timeEntries: true } },
      },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async getTotalTimeLogged(projectId: string): Promise<number> {
    const result = await this.prisma.timeEntry.aggregate({
      where: { projectId, isArchived: false },
      _sum: { durationMinutes: true },
    });
    return result._sum.durationMinutes ?? 0;
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      clientName: string;
      status: ProjectStatus;
      worth: ProjectWorth;
      budget: number;
      price: number;
      startDate: Date;
      endDate: Date;
      projectLeadId: string;
    }>,
  ): Promise<Project> {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) throw new NotFoundException('Project not found');

    if (data.status && data.status !== project.status) {
      const allowed = STATUS_TRANSITIONS[project.status];
      if (!allowed.includes(data.status)) {
        throw new UnprocessableEntityException('INVALID_STATUS_TRANSITION');
      }
    }

    return this.prisma.project.update({ where: { id }, data });
  }

  async archive(id: string): Promise<void> {
    await this.prisma.project.update({ where: { id }, data: { isArchived: true } });
  }

  async addMember(projectId: string, userId: string, role: 'LEAD' | 'DEVELOPER', addedById: string) {
    // Validate user exists
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('USER_NOT_FOUND');

    const existing = await this.prisma.projectMember.findFirst({
      where: { projectId, userId, removedAt: null },
    });
    if (existing) throw new UnprocessableEntityException('ALREADY_MEMBER');

    return this.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: { removedAt: null, role, addedById, joinedAt: new Date() },
      create: { projectId, userId, role, addedById },
    });
  }

  async removeMember(projectId: string, userId: string): Promise<void> {
    await this.prisma.projectMember.updateMany({
      where: { projectId, userId },
      data: { removedAt: new Date() },
    });
  }

  async getMembers(projectId: string) {
    return this.prisma.projectMember.findMany({
      where: { projectId, removedAt: null },
      include: { user: { select: { id: true, name: true, email: true, role: true, avatarUrl: true } } },
    });
  }

  async generateUploadUrl(
    projectId: string,
    uploadedById: string,
    params: { fileName: string; contentType: string; fileSize: number },
  ) {
    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(params.contentType)) {
      throw new UnprocessableEntityException('INVALID_MIME_TYPE');
    }
    if (params.fileSize > MAX_DOCUMENT_SIZE) {
      throw new UnprocessableEntityException('FILE_TOO_LARGE');
    }

    const documentId = randomBytes(12).toString('hex');
    const ext = params.fileName.split('.').pop() ?? 'bin';
    const key = `projects/${projectId}/docs/${documentId}.${ext}`;

    const bucket = 'dpt-uploads';
    const uploadUrl = await this.storageService.getUploadUrl(key, params.contentType, params.fileSize);
    const fileUrl = `https://${bucket}.s3.ap-southeast-1.amazonaws.com/${key}`;

    // Store a pending record keyed by documentId for confirmation step
    // We use a temp entry with fileKey set — confirmed in confirmUpload
    await this.prisma.supportingDocument.create({
      data: {
        id: documentId,
        projectId,
        name: params.fileName,
        fileUrl,
        fileKey: key,
        fileSize: params.fileSize,
        mimeType: params.contentType,
        uploadedById,
      },
    });

    return { uploadUrl, fileUrl, documentId };
  }

  async confirmUpload(documentId: string, name: string) {
    const doc = await this.prisma.supportingDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    return this.prisma.supportingDocument.update({ where: { id: documentId }, data: { name } });
  }

  async getDocuments(projectId: string) {
    return this.prisma.supportingDocument.findMany({
      where: { projectId },
      include: { uploadedBy: { select: { id: true, name: true } } },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async deleteDocument(documentId: string): Promise<void> {
    const doc = await this.prisma.supportingDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');

    await this.storageService.deleteObject(doc.fileKey);
    await this.prisma.supportingDocument.delete({ where: { id: documentId } });
  }
}
