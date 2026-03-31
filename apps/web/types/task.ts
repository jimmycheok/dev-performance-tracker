export interface TaskUser {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: 'BACKLOG' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  position: number;
  tags: string[];
  estimatedHours?: string;
  dueDate?: string;
  assignee?: TaskUser;
  reporter?: TaskUser;
  totalTimeLoggedMinutes?: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskStatusHistoryEntry {
  fromStatus: Task['status'];
  toStatus: Task['status'];
  movedBy: { id: string; name: string };
  movedAt: string;
}

export interface TaskDetail extends Task {
  project?: { id: string; name: string };
  statusHistory?: TaskStatusHistoryEntry[];
}
