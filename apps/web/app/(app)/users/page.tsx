'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { UserCreateForm } from '@/features/users/components/UserCreateForm';
import { useCurrentUser } from '@/hooks/use-current-user';

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  avatarUrl: string | null;
  createdAt: string;
}

interface UsersResponse {
  data: UserItem[];
  pagination: { page: number; limit: number; total: number };
}

const ROLE_BADGE_CLASSES: Record<string, string> = {
  SUPER_ADMIN: 'bg-red-500/10 text-red-400 border-red-500/20',
  PROJECT_LEAD: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  DEVELOPER: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  PROJECT_LEAD: 'Project Lead',
  DEVELOPER: 'Developer',
};

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  // Simple debounce using useEffect pattern without useState for timer
  // We re-implement inline to avoid extra deps
  const [, setTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  // Track debounced with a simple approach
  const [debounced, setDebounced] = useState(value);

  // We use a ref-less approach: update after delay
  useState(() => {
    setTimer((prev) => {
      if (prev) clearTimeout(prev);
      return setTimeout(() => setDebounced(value), delay);
    });
    setDebouncedValue(value);
    return undefined;
  });

  return debounced ?? debouncedValue;
}

export default function UsersPage() {
  const router = useRouter();
  const { user, isLoading: userLoading } = useCurrentUser();
  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page] = useState(1);
  const queryClient = useQueryClient();

  // Simple debounce via state + effect approach
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Redirect if not Super Admin
  if (!userLoading && user && user.role !== 'SUPER_ADMIN') {
    router.replace('/projects');
    return null;
  }

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await apiClient.get<{ success: boolean } & UsersResponse>(`/api/v1/users?${params}`);
      return res.data;
    },
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await apiClient.patch(`/api/v1/users/${id}/status`, { isActive });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearch(e.target.value);
    // Debounce: update after 400ms
    const timeout = setTimeout(() => setDebouncedSearch(e.target.value), 400);
    return () => clearTimeout(timeout);
  }

  if (userLoading) {
    return (
      <div className="p-8 text-zinc-400">Loading...</div>
    );
  }

  const users = data?.data ?? [];

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">User Management</h1>
          <p className="text-zinc-400 text-sm mt-1">Manage team members and their access.</p>
        </div>
        <Button
          onClick={() => setSheetOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          Add User
        </Button>
      </div>

      {/* Search */}
      <div className="mb-4">
        <Input
          placeholder="Search by name or email..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
        />
      </div>

      {/* Table */}
      <div className="rounded-md border border-zinc-800 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-zinc-800 hover:bg-transparent">
              <TableHead className="text-zinc-400">Name</TableHead>
              <TableHead className="text-zinc-400">Email</TableHead>
              <TableHead className="text-zinc-400">Role</TableHead>
              <TableHead className="text-zinc-400">Status</TableHead>
              <TableHead className="text-zinc-400 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-zinc-500 py-8">
                  Loading users...
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-zinc-500 py-8">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => (
                <TableRow key={u.id} className="border-zinc-800 hover:bg-zinc-900/50">
                  <TableCell className="text-zinc-100 font-medium">{u.name}</TableCell>
                  <TableCell className="text-zinc-400">{u.email}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={ROLE_BADGE_CLASSES[u.role] ?? 'text-zinc-400'}
                    >
                      {ROLE_LABELS[u.role] ?? u.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        u.isActive ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.isActive ? 'bg-emerald-400' : 'bg-zinc-600'
                        }`}
                      />
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={toggleStatusMutation.isPending}
                      onClick={() => {
                        if (
                          !u.isActive ||
                          window.confirm(`Deactivate ${u.name}? This will revoke all their sessions.`)
                        ) {
                          toggleStatusMutation.mutate({ id: u.id, isActive: !u.isActive });
                        }
                      }}
                      className={
                        u.isActive
                          ? 'text-zinc-400 hover:text-red-400 hover:bg-red-500/10'
                          : 'text-zinc-400 hover:text-emerald-400 hover:bg-emerald-500/10'
                      }
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data?.pagination && (
        <p className="text-xs text-zinc-500 mt-3">
          Showing {users.length} of {data.pagination.total} users
        </p>
      )}

      {/* Add User Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="bg-zinc-950 border-zinc-800 text-zinc-100 w-[420px]">
          <SheetHeader>
            <SheetTitle className="text-zinc-50">Add New User</SheetTitle>
          </SheetHeader>
          <div className="mt-6">
            <UserCreateForm onSuccess={() => setSheetOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
