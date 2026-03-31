'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ProjectCreateForm } from '@/features/projects/components/ProjectCreateForm';
import { useCurrentUser } from '@/hooks/use-current-user';
import { Users } from 'lucide-react';

interface ProjectLead {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface ProjectItem {
  id: string;
  name: string;
  clientName: string | null;
  status: string;
  worth: string;
  memberCount: number;
  projectLead: ProjectLead | null;
  createdAt: string;
}

interface ProjectsResponse {
  data: ProjectItem[];
  pagination: { page: number; limit: number; total: number };
}

const WORTH_STYLES: Record<string, { badge: string; label: string }> = {
  HIGH: { badge: 'bg-red-400/10 text-red-400 border-red-400/20', label: 'High' },
  MEDIUM: { badge: 'bg-amber-400/10 text-amber-400 border-amber-400/20', label: 'Medium' },
  LOW: { badge: 'bg-zinc-400/10 text-zinc-400 border-zinc-400/20', label: 'Low' },
};

const STATUS_STYLES: Record<string, { chip: string; label: string }> = {
  PLANNING: { chip: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20', label: 'Planning' },
  ACTIVE: { chip: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label: 'Active' },
  ON_HOLD: { chip: 'bg-amber-500/10 text-amber-400 border-amber-500/20', label: 'On Hold' },
  COMPLETED: { chip: 'bg-blue-500/10 text-blue-400 border-blue-500/20', label: 'Completed' },
  CANCELLED: { chip: 'bg-red-500/10 text-red-400 border-red-500/20', label: 'Cancelled' },
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function ProjectsPage() {
  const { user } = useCurrentUser();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [worthFilter, setWorthFilter] = useState<string>('ALL');
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['projects', statusFilter, worthFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: '1', limit: '50' });
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (worthFilter !== 'ALL') params.set('worth', worthFilter);
      const res = await apiClient.get<{ success: boolean } & ProjectsResponse>(
        `/api/v1/projects?${params}`,
      );
      return res.data;
    },
    enabled: !!user,
  });

  const projects = data?.data ?? [];

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">Projects</h1>
          <p className="text-zinc-400 text-sm mt-1">
            {data?.pagination ? `${data.pagination.total} project${data.pagination.total !== 1 ? 's' : ''}` : 'Loading...'}
          </p>
        </div>
        {user?.role === 'SUPER_ADMIN' && (
          <Button
            onClick={() => setSheetOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Create Project
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-6">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] bg-zinc-900 border-zinc-700 text-zinc-300">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-700">
            <SelectItem value="ALL" className="text-zinc-300">All Statuses</SelectItem>
            <SelectItem value="PLANNING" className="text-zinc-300">Planning</SelectItem>
            <SelectItem value="ACTIVE" className="text-zinc-300">Active</SelectItem>
            <SelectItem value="ON_HOLD" className="text-zinc-300">On Hold</SelectItem>
            <SelectItem value="COMPLETED" className="text-zinc-300">Completed</SelectItem>
            <SelectItem value="CANCELLED" className="text-zinc-300">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Select value={worthFilter} onValueChange={setWorthFilter}>
          <SelectTrigger className="w-[140px] bg-zinc-900 border-zinc-700 text-zinc-300">
            <SelectValue placeholder="All Worth" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-700">
            <SelectItem value="ALL" className="text-zinc-300">All Worth</SelectItem>
            <SelectItem value="HIGH" className="text-zinc-300">High</SelectItem>
            <SelectItem value="MEDIUM" className="text-zinc-300">Medium</SelectItem>
            <SelectItem value="LOW" className="text-zinc-300">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Project grid */}
      {isLoading ? (
        <div className="text-zinc-400 py-12 text-center">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-zinc-500 py-12 text-center">No projects found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((project) => {
            const worth = WORTH_STYLES[project.worth] ?? WORTH_STYLES.LOW;
            const status = STATUS_STYLES[project.status] ?? STATUS_STYLES.PLANNING;
            return (
              <div
                key={project.id}
                className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col gap-3 hover:border-zinc-700 transition-colors"
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-zinc-50 leading-tight">
                    {project.name}
                  </h2>
                  <Badge variant="outline" className={`shrink-0 text-xs ${worth.badge}`}>
                    {worth.label}
                  </Badge>
                </div>

                {project.clientName && (
                  <p className="text-sm text-zinc-500">{project.clientName}</p>
                )}

                {/* Status chip */}
                <div>
                  <Badge variant="outline" className={`text-xs ${status.chip}`}>
                    {status.label}
                  </Badge>
                </div>

                {/* Project lead */}
                {project.projectLead ? (
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={project.projectLead.avatarUrl ?? undefined} />
                      <AvatarFallback className="text-[10px] bg-zinc-700 text-zinc-300">
                        {getInitials(project.projectLead.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-zinc-400">{project.projectLead.name}</span>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-600 italic">No project lead assigned</p>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between mt-auto pt-2 border-t border-zinc-800">
                  <div className="flex items-center gap-1 text-xs text-zinc-500">
                    <Users className="h-3 w-3" />
                    <span>{project.memberCount} member{project.memberCount !== 1 ? 's' : ''}</span>
                  </div>
                  <Link href={`/projects/${project.id}`}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-7"
                    >
                      Open →
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="bg-zinc-950 border-zinc-800 text-zinc-100 w-[480px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-zinc-50">Create New Project</SheetTitle>
          </SheetHeader>
          <div className="mt-6">
            <ProjectCreateForm onSuccess={() => setSheetOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
