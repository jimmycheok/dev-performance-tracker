'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

interface ProjectLayoutProps {
  children: React.ReactNode;
  params: { id: string };
}

const tabs = [
  { label: 'Overview', href: (id: string) => `/projects/${id}` },
  { label: 'Kanban', href: (id: string) => `/projects/${id}/kanban` },
  { label: 'Time', href: (id: string) => `/projects/${id}/time` },
];

export default function ProjectLayout({ children, params }: ProjectLayoutProps) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col min-h-full">
      {/* Sub-navigation tabs */}
      <div className="border-b border-zinc-800 bg-zinc-950 px-8">
        <nav className="flex gap-0 -mb-px">
          {tabs.map((tab) => {
            const href = tab.href(params.id);
            const isActive =
              tab.label === 'Overview'
                ? pathname === href
                : pathname.startsWith(href);
            return (
              <Link
                key={tab.label}
                href={href}
                className={cn(
                  'px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                  isActive
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-600',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Page content */}
      <div className="flex-1">{children}</div>
    </div>
  );
}
