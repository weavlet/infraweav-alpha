'use client';

import {
  Cloud,
  Server,
  Play,
  Square,
  Trash2,
  Rocket,
  CheckCircle,
  XCircle,
  Loader2,
  Activity,
  Database,
  HardDrive,
  Network,
  Container,
  Zap,
  MessageSquare,
} from 'lucide-react';
import { cn, timeAgo } from '@/lib/utils';
import type { ActivityLog } from '@/lib/types';

const actionIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  'connection.create': Cloud,
  'connection.delete': Cloud,
  'vm.create': Server,
  'vm.start': Play,
  'vm.stop': Square,
  'vm.delete': Trash2,
  'database.create': Database,
  'database.delete': Database,
  'networking.create': Network,
  'networking.delete': Network,
  'storage.create': HardDrive,
  'storage.delete': HardDrive,
  'containers.create': Container,
  'containers.delete': Container,
  'serverless.create': Zap,
  'serverless.delete': Zap,
  'queues.create': MessageSquare,
  'queues.delete': MessageSquare,
  'deploy.started': Rocket,
  'deploy.vm_created': Server,
  'deploy.vm_ready': CheckCircle,
  'deploy.app_deploying': Loader2,
  'deploy.completed': CheckCircle,
  'deploy.failed': XCircle,
};

const statusStyles: Record<string, string> = {
  success: 'text-success',
  failed: 'text-error',
  in_progress: 'text-warning',
};

const actorStyles: Record<string, string> = {
  dashboard: 'bg-accent/10 text-accent',
  cli: 'bg-success/10 text-success',
  mcp: 'bg-warning/10 text-warning',
  system: 'bg-text-secondary/10 text-text-secondary',
};

export function ActivityTimeline({ logs }: { logs: ActivityLog[] }) {
  return (
    <div className="space-y-1">
      {logs.map((log) => {
        const Icon = actionIcons[log.action] || Activity;
        return (
          <div
            key={log.id}
            className="flex items-start gap-3 px-4 py-3 hover:bg-surface2/50 rounded-lg transition-colors"
          >
            <div className={cn('mt-0.5 p-1.5 rounded-lg bg-surface2', statusStyles[log.status])}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm">{log.message || log.action}</p>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={cn(
                    'px-1.5 py-0.5 text-[10px] rounded font-medium uppercase',
                    actorStyles[log.actor] || actorStyles.system
                  )}
                >
                  {log.actor}
                </span>
                <span className="text-xs text-text-secondary">{timeAgo(log.createdAt)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
