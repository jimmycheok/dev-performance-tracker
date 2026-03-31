import { Suspense } from 'react';
import { KanbanFilterBar } from '@/features/kanban/components/KanbanFilterBar';
import { KanbanPageClient } from '@/features/kanban/components/KanbanPageClient';

interface KanbanPageProps {
  params: { id: string };
}

export default function KanbanPage({ params }: KanbanPageProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-zinc-800 px-6 py-3">
        <Suspense fallback={null}>
          <KanbanFilterBar projectId={params.id} />
        </Suspense>
      </div>
      <div className="flex-1 overflow-hidden p-4">
        <Suspense
          fallback={
            <div className="text-zinc-500 text-sm">Loading board...</div>
          }
        >
          <KanbanPageClient projectId={params.id} />
        </Suspense>
      </div>
    </div>
  );
}
