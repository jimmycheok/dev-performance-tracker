'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, FolderKanban, Users, Clock, LogOut, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TimerWidget } from '@/features/time-logging/components/TimerWidget';
import { useCurrentUser } from '@/hooks/use-current-user';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth.store';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

const navItems: NavItem[] = [
  { href: '/projects', label: 'Projects', icon: FolderKanban, roles: ['SUPER_ADMIN', 'PROJECT_LEAD', 'DEVELOPER'] },
  { href: '/users', label: 'Users', icon: Users, roles: ['SUPER_ADMIN'] },
];

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, accessToken, clearAuth } = useAuthStore();
  const { user: currentUser } = useCurrentUser();

  // Auth guard: redirect to login if no access token
  useEffect(() => {
    if (!accessToken) {
      router.replace('/login');
    }
  }, [accessToken, router]);

  if (!accessToken) return null;

  const displayUser = currentUser ?? user;
  const userRole = displayUser?.role ?? '';

  const visibleNavItems = navItems.filter((item) => item.roles.includes(userRole));

  function handleLogout() {
    clearAuth();
    router.replace('/login');
  }

  return (
    <div className="min-h-screen bg-[#09090B]">
      {/* Fixed sidebar */}
      <aside className="w-[240px] fixed left-0 top-0 h-full bg-[#09090B] border-r border-zinc-800 flex flex-col z-30">
        {/* Logo */}
        <div className="h-[56px] flex items-center px-6 border-b border-zinc-800 shrink-0">
          <span className="text-lg font-bold text-zinc-50 tracking-tight font-mono">DPT</span>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User section at bottom */}
        <div className="border-t border-zinc-800 p-3 shrink-0">
          <Link
            href="/profile"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-zinc-800/60 transition-colors mb-1"
          >
            <Avatar className="h-7 w-7">
              <AvatarImage src={displayUser?.avatarUrl ?? undefined} alt={displayUser?.name ?? 'User'} />
              <AvatarFallback className="text-xs bg-zinc-700 text-zinc-200">
                {displayUser?.name ? getInitials(displayUser.name) : <User className="h-3 w-3" />}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-zinc-200 truncate">{displayUser?.name ?? 'Profile'}</p>
              <p className="text-xs text-zinc-500 truncate">{displayUser?.email ?? ''}</p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 px-3"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Fixed top nav */}
      <header className="h-[56px] fixed top-0 left-[240px] right-0 bg-[#09090B] border-b border-zinc-800 flex items-center px-6 z-20">
        <div className="flex-1" />
        {/* Timer widget slot */}
        <TimerWidget />
      </header>

      {/* Main content area */}
      <main className="ml-[240px] mt-[56px] flex-1 overflow-auto min-h-[calc(100vh-56px)]">{children}</main>
    </div>
  );
}
