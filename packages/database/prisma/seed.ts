import { PrismaClient, UserRole, ProjectStatus, ProjectWorth, TaskStatus, TaskPriority, ProjectMemberRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;
const DEFAULT_PASSWORD = 'Password123!';

async function main() {
  console.log('Seeding database...');

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  // Create Super Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@appbaystudio.com' },
    update: {},
    create: {
      name: 'Super Admin',
      email: 'admin@appbaystudio.com',
      passwordHash: hashedPassword,
      role: UserRole.SUPER_ADMIN,
    },
  });

  // Create Project Lead
  const lead = await prisma.user.upsert({
    where: { email: 'lead@appbaystudio.com' },
    update: {},
    create: {
      name: 'Project Lead',
      email: 'lead@appbaystudio.com',
      passwordHash: hashedPassword,
      role: UserRole.PROJECT_LEAD,
    },
  });

  // Create Developer 1
  const dev1 = await prisma.user.upsert({
    where: { email: 'dev1@appbaystudio.com' },
    update: {},
    create: {
      name: 'Developer One',
      email: 'dev1@appbaystudio.com',
      passwordHash: hashedPassword,
      role: UserRole.DEVELOPER,
    },
  });

  // Create Developer 2
  const dev2 = await prisma.user.upsert({
    where: { email: 'dev2@appbaystudio.com' },
    update: {},
    create: {
      name: 'Developer Two',
      email: 'dev2@appbaystudio.com',
      passwordHash: hashedPassword,
      role: UserRole.DEVELOPER,
    },
  });

  // Create a sample project
  const project = await prisma.project.upsert({
    where: { id: 'sample-project-001' },
    update: {},
    create: {
      id: 'sample-project-001',
      name: 'DPT Internal Platform',
      description: 'Developer Performance Tracker internal project for team usage.',
      clientName: 'Appbay Studio',
      status: ProjectStatus.ACTIVE,
      worth: ProjectWorth.HIGH,
      createdById: admin.id,
      projectLeadId: lead.id,
      startDate: new Date('2026-01-01'),
    },
  });

  // Add members to project
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: lead.id } },
    update: {},
    create: {
      projectId: project.id,
      userId: lead.id,
      role: ProjectMemberRole.LEAD,
      addedById: admin.id,
    },
  });

  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: dev1.id } },
    update: {},
    create: {
      projectId: project.id,
      userId: dev1.id,
      role: ProjectMemberRole.DEVELOPER,
      addedById: lead.id,
    },
  });

  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId: project.id, userId: dev2.id } },
    update: {},
    create: {
      projectId: project.id,
      userId: dev2.id,
      role: ProjectMemberRole.DEVELOPER,
      addedById: lead.id,
    },
  });

  // Create 4 tasks across different status columns
  const tasks = [
    {
      id: 'task-001',
      title: 'Set up CI/CD pipeline',
      description: 'Configure GitHub Actions for automated testing and deployment.',
      status: TaskStatus.BACKLOG,
      priority: TaskPriority.HIGH,
      position: 0,
      reporterId: lead.id,
      assigneeId: dev1.id,
    },
    {
      id: 'task-002',
      title: 'Implement authentication module',
      description: 'Build JWT-based authentication with refresh token rotation.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.CRITICAL,
      position: 0,
      reporterId: lead.id,
      assigneeId: dev1.id,
    },
    {
      id: 'task-003',
      title: 'Design database schema',
      description: 'Create Prisma schema for all entities.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.HIGH,
      position: 0,
      reporterId: admin.id,
      assigneeId: dev2.id,
    },
    {
      id: 'task-004',
      title: 'Project kickoff meeting',
      description: 'Initial planning and requirements gathering session.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      position: 0,
      reporterId: admin.id,
      assigneeId: lead.id,
    },
  ];

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {},
      create: {
        ...task,
        projectId: project.id,
      },
    });
  }

  console.log('Seed complete!');
  console.log(`
Seeded users:
  Super Admin: admin@appbaystudio.com (password: ${DEFAULT_PASSWORD})
  Project Lead: lead@appbaystudio.com (password: ${DEFAULT_PASSWORD})
  Developer 1:  dev1@appbaystudio.com (password: ${DEFAULT_PASSWORD})
  Developer 2:  dev2@appbaystudio.com (password: ${DEFAULT_PASSWORD})

Seeded project: "${project.name}" with 4 tasks across all status columns.
  `);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
