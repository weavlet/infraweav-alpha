'use client';

import { Cloud, Trash2 } from 'lucide-react';
import { cn, timeAgo } from '@/lib/utils';
import type { Connection } from '@/lib/types';

export function ConnectionCard({
  connection,
  onDelete,
}: {
  connection: Connection;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="bg-surface rounded-xl border border-border p-4 hover:border-border-hover transition-colors">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent/10">
            <Cloud className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h3 className="text-sm font-medium">{connection.displayName}</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              {connection.provider.toUpperCase()} &middot; {connection.projectId}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'px-2 py-0.5 text-xs rounded-full',
              connection.status === 'active'
                ? 'bg-success/10 text-success'
                : 'bg-error/10 text-error'
            )}
          >
            {connection.status}
          </span>
          <button
            onClick={() => onDelete(connection.id)}
            className="p-1.5 rounded-lg hover:bg-surface2 text-text-secondary hover:text-error transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="text-xs text-text-secondary mt-3">
        Connected {timeAgo(connection.createdAt)}
      </p>
    </div>
  );
}
