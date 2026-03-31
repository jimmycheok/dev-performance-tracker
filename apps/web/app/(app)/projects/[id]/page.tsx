'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DocumentUploadPanel } from '@/features/projects/components/DocumentUploadPanel';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useToast } from '@/hooks/use-toast';
import { Calendar, DollarSign, Users, Clock } from 'lucide-react';

interface ProjectMember {
  userId: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  joinedAt: string;
}

interface ProjectDetail {
  id: string;
  name: string;
  description: string | null;
  clientName: string | null;
  status: string;
  worth: string;
  budget: string | null;
  price: string | null;
  startDate: string | null;
  endDate: string | null;
  projectLead: { id: string; name: string; avatarUrl: string | null } | null;
  members: Array<ProjectMember & { user: { id: string; name: string; email: string; role: string; avatarUrl: string | null } }>;
  totalTimeLoggedMinutes: number;
  _count: { timeEntries: number };
}

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

const WORTH_STYLES: Record<string, string> = {
  HIGH: 'bg-red-400/10 text-red-400 border-red-400/20',
  MEDIUM: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  LOW: 'bg-zinc-400/10 text-zinc-400 border-zinc-400/20',
};

const STATUS_STYLES: Record<string, { chip: string; label: string }> = {
  PLANNING: { chip: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20', label: 'Planning' },
  ACTIVE: { chip: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label: 'Active' },
  ON_HOLD: { chip: 'bg-amber-500/10 text-amber-400 border-amber-500/20', label: 'On Hold' },
  COMPLETED: { chip: 'bg-blue-500/10 text-blue-400 border-blue-500/20', label: 'Completed' },
  CANCELLED: { chip: 'bg-red-500/10 text-red-400 border-red-500/20', label: 'Cancelled' },
};

function getInitials(name: string): string {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ProjectOverviewPage({ params }: { params: { id: string } }) {
  const projectId = params.id;
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddMember, setShowAddMember] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [memberRole, setMemberRole] = useState<'LEAD' | 'DEVELOPER'>('DEVELOPER');

  const { data: projectData, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: ProjectDetail }>(`/api/v1/projects/${projectId}`);
      return res.data.data;
    },
    enabled: !!user,
  });

  const { data: usersData } = useQuery({
    queryKey: ['users-for-member'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: UserOption[] }>('/api/v1/users?limit=100');
      return res.data.data;
    },
    enabled: user?.role === 'SUPER_ADMIN' || user?.role === 'PROJECT_LEAD',
  });

  const addMemberMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/api/v1/projects/${projectId}/members`, {
        userId: selectedUserId,
        role: memberRole,
      });
    },
    onSuccess: () => {
      toast({ title: 'Member added successfully.' });
      setShowAddMember(false);
      setSelectedUserId('');
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      const msg = err.response?.data?.message ?? 'Failed to add member';
      toast({ title: 'Error', description: Array.isArray(msg) ? msg.join(', ') : msg, variant: 'destructive' });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiClient.delete(`/api/v1/projects/${projectId}/members/${userId}`);
    },
    onSuccess: () => {
      toast({ title: 'Member removed.' });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    },
  });

  const canManageMembers =
    user?.role === 'SUPER_ADMIN' ||
    (user?.role === 'PROJECT_LEAD' &&
      projectData?.members.some((m) => m.userId === user.id && m.role === 'LEAD'));

  if (isLoading) {
    return <div className="p-8 text-zinc-400">Loading project...</div>;
  }

  if (!projectData) {
    return <div className="p-8 text-red-400">Project not found or access denied.</div>;
  }

  const project = projectData;
  const worth = WORTH_STYLES[project.worth] ?? WORTH_STYLES.LOW;
  const status = STATUS_STYLES[project.status] ?? STATUS_STYLES.PLANNING;
  const availableUsers = (usersData ?? []).filter(
    (u) => !project.members.some((m) => m.userId === u.id),
  );

  return (
    <div className="p-8 space-y-8">
      {/* Project Header */}
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Badge variant="outline" className={`text-sm px-3 py-1 ${worth}`}>
                {project.worth}
              </Badge>
              <Badge variant="outline" className={`text-sm px-3 py-1 ${status.chip}`}>
                {status.label}
              </Badge>
            </div>
            <h1 className="text-3xl font-bold text-zinc-50">{project.name}</h1>
            {project.description && (
              <p className="text-zinc-400 mt-2 max-w-2xl">{project.description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Project Details */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Details</h2>
          <div className="space-y-3">
            {project.clientName && (
              <div className="flex items-center gap-2">
                <span className="text-zinc-500 text-sm w-24 shrink-0">Client</span>
                <span className="text-zinc-200 text-sm">{project.clientName}</span>
              </div>
            )}
            {project.budget && (
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-zinc-500" />
                <span className="text-zinc-500 text-sm w-20 shrink-0">Budget</span>
                <span className="text-zinc-200 text-sm">MYR {parseFloat(project.budget).toLocaleString()}</span>
              </div>
            )}
            {project.price && (
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-zinc-500" />
                <span className="text-zinc-500 text-sm w-20 shrink-0">Price</span>
                <span className="text-zinc-200 text-sm">MYR {parseFloat(project.price).toLocaleString()}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-zinc-500" />
              <span className="text-zinc-500 text-sm w-20 shrink-0">Start</span>
              <span className="text-zinc-200 text-sm">{formatDate(project.startDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-zinc-500" />
              <span className="text-zinc-500 text-sm w-20 shrink-0">End</span>
              <span className="text-zinc-200 text-sm">{formatDate(project.endDate)}</span>
            </div>
            {project.projectLead && (
              <div className="flex items-center gap-2">
                <span className="text-zinc-500 text-sm w-24 shrink-0">Lead</span>
                <div className="flex items-center gap-2">
                  <Avatar className="h-5 w-5">
                    <AvatarImage src={project.projectLead.avatarUrl ?? undefined} />
                    <AvatarFallback className="text-[10px] bg-zinc-700 text-zinc-300">
                      {getInitials(project.projectLead.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-zinc-200 text-sm">{project.projectLead.name}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Stats */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Quick Stats</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <Users className="h-5 w-5 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-zinc-50">{project.members.length}</p>
              <p className="text-xs text-zinc-500 mt-1">Members</p>
            </div>
            <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <Clock className="h-5 w-5 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-zinc-50">
                {formatMinutes(project.totalTimeLoggedMinutes)}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Time Logged</p>
            </div>
          </div>
        </div>
      </div>

      {/* Members Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-zinc-100">Team Members</h2>
          {canManageMembers && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddMember(!showAddMember)}
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              {showAddMember ? 'Cancel' : '+ Add Member'}
            </Button>
          )}
        </div>

        {/* Add Member inline form */}
        {showAddMember && (
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-4 mb-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-zinc-300 text-xs">User</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-zinc-300 h-9">
                    <SelectValue placeholder="Select user..." />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-700">
                    {availableUsers.map((u) => (
                      <SelectItem key={u.id} value={u.id} className="text-zinc-300">
                        {u.name} ({u.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-zinc-300 text-xs">Role</Label>
                <Select value={memberRole} onValueChange={(v) => setMemberRole(v as 'LEAD' | 'DEVELOPER')}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-zinc-300 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-700">
                    <SelectItem value="DEVELOPER" className="text-zinc-300">Developer</SelectItem>
                    <SelectItem value="LEAD" className="text-zinc-300">Lead</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!selectedUserId || addMemberMutation.isPending}
              onClick={() => addMemberMutation.mutate()}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {addMemberMutation.isPending ? 'Adding...' : 'Add Member'}
            </Button>
          </div>
        )}

        {/* Member list */}
        {project.members.length === 0 ? (
          <p className="text-zinc-500 text-sm">No members assigned yet.</p>
        ) : (
          <div className="space-y-2">
            {project.members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={member.user.avatarUrl ?? undefined} />
                    <AvatarFallback className="text-xs bg-zinc-700 text-zinc-300">
                      {getInitials(member.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm text-zinc-200 font-medium">{member.user.name}</p>
                    <p className="text-xs text-zinc-500">{member.user.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-400">
                    {member.role === 'LEAD' ? 'Lead' : 'Developer'}
                  </Badge>
                  {canManageMembers && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={removeMemberMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Remove ${member.user.name} from the project?`)) {
                          removeMemberMutation.mutate(member.userId);
                        }
                      }}
                      className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10 h-7 px-2"
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Supporting Documents */}
      <div>
        <h2 className="text-lg font-semibold text-zinc-100 mb-4">Supporting Documents</h2>
        <DocumentUploadPanel projectId={projectId} canUpload={user?.role === 'SUPER_ADMIN'} />
      </div>
    </div>
  );
}
