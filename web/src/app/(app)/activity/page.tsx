'use client';

import { Activity as ActivityIcon, Loader2 } from 'lucide-react';
import { useActivity } from '@/hooks/use-activity';
import { ActivityTimeline } from '@/components/activity/activity-timeline';

export default function ActivityPage() {
  const { data: logs, isLoading } = useActivity({ limit: 100 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium">Activity Log</h2>
        <p className="text-sm text-text-secondary mt-1">
          Track all actions across your infrastructure
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-text-secondary" />
        </div>
      ) : logs && logs.length > 0 ? (
        <div className="bg-surface rounded-xl border border-border py-2">
          <ActivityTimeline logs={logs} />
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-text-secondary">
          <ActivityIcon className="h-10 w-10 mb-3 opacity-50" />
          <p className="text-sm">No activity yet</p>
          <p className="text-xs mt-1">Actions will appear here as you manage your infrastructure</p>
        </div>
      )}
    </div>
  );
}
