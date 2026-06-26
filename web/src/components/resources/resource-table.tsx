'use client';

import { Play, Square, Trash2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Resource, ResourceCategory } from '@/lib/types';

const statusColors: Record<string, string> = {
  running: 'bg-success/10 text-success',
  stopped: 'bg-text-secondary/10 text-text-secondary',
  provisioning: 'bg-warning/10 text-warning',
  staging: 'bg-warning/10 text-warning',
  terminated: 'bg-error/10 text-error',
  error: 'bg-error/10 text-error',
  active: 'bg-success/10 text-success',
  available: 'bg-success/10 text-success',
  deleting: 'bg-error/10 text-error',
};

const categoryColors: Record<string, string> = {
  vm: 'bg-blue-500/10 text-blue-400',
  database: 'bg-purple-500/10 text-purple-400',
  networking: 'bg-cyan-500/10 text-cyan-400',
  storage: 'bg-green-500/10 text-green-400',
  containers: 'bg-orange-500/10 text-orange-400',
  serverless: 'bg-yellow-500/10 text-yellow-400',
  queues: 'bg-pink-500/10 text-pink-400',
};

const categoryLabels: Record<string, string> = {
  vm: 'VM',
  database: 'Database',
  networking: 'Network',
  storage: 'Storage',
  containers: 'Container',
  serverless: 'Serverless',
  queues: 'Queue',
};

function getInfoColumns(r: Resource): { col1: string; col2: string } {
  const cat = (r.type || 'vm') as ResourceCategory;
  const meta = r.metadata || {};
  const outputs = r.outputs || {};

  switch (cat) {
    case 'vm':
      return {
        col1: r.zone || r.region || '--',
        col2: r.machineType || '--',
      };
    case 'database':
      return {
        col1: (meta.engine as string) || '--',
        col2: (outputs.endpoints as Record<string, string>)?.primary || r.region || '--',
      };
    case 'storage':
      return {
        col1: (meta.location as string) || r.region || '--',
        col2: (meta.storageClass as string) || '--',
      };
    case 'networking':
      return {
        col1: r.region || '--',
        col2: (meta.cidrBlock as string) || '--',
      };
    case 'containers':
      return {
        col1: (meta.mode as string) || '--',
        col2: (meta.image as string) || '--',
      };
    case 'serverless':
      return {
        col1: (meta.runtime as string) || '--',
        col2: (meta.trigger as string) || '--',
      };
    case 'queues':
      return {
        col1: (meta.queueType as string) || '--',
        col2: (meta.fifo ? 'FIFO' : 'Standard'),
      };
    default:
      return { col1: r.region || '--', col2: '--' };
  }
}

function supportsStartStop(type: string): boolean {
  return type === 'vm' || type === 'database';
}

export function ResourceTable({
  resources,
  onAction,
  onDelete,
  actionLoading,
}: {
  resources: Resource[];
  onAction: (id: string, action: 'start' | 'stop') => void;
  onDelete: (id: string) => void;
  actionLoading?: string;
}) {
  return (
    <div className="bg-surface rounded-xl border border-border overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xs font-medium text-text-secondary px-4 py-3">Name</th>
            <th className="text-left text-xs font-medium text-text-secondary px-4 py-3">Type</th>
            <th className="text-left text-xs font-medium text-text-secondary px-4 py-3">Status</th>
            <th className="text-left text-xs font-medium text-text-secondary px-4 py-3">Info</th>
            <th className="text-left text-xs font-medium text-text-secondary px-4 py-3">Detail</th>
            <th className="text-right text-xs font-medium text-text-secondary px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {resources.map((r) => {
            const cat = (r.type || 'vm') as string;
            const info = getInfoColumns(r);
            return (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface2/50 transition-colors">
                <td className="px-4 py-3">
                  <span className="text-sm font-medium">{r.name}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={cn('px-2 py-0.5 text-xs rounded-full font-medium', categoryColors[cat] || 'bg-text-secondary/10 text-text-secondary')}>
                    {categoryLabels[cat] || cat}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={cn('px-2 py-0.5 text-xs rounded-full', statusColors[r.status] || 'bg-text-secondary/10 text-text-secondary')}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">{info.col1}</td>
                <td className="px-4 py-3 text-sm text-text-secondary font-mono">{info.col2}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {actionLoading === r.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-text-secondary" />
                    ) : (
                      <>
                        {supportsStartStop(cat) && r.status === 'stopped' && (
                          <button
                            onClick={() => onAction(r.id, 'start')}
                            className="p-1.5 rounded-lg hover:bg-success/10 text-text-secondary hover:text-success transition-colors"
                            title="Start"
                          >
                            <Play className="h-4 w-4" />
                          </button>
                        )}
                        {supportsStartStop(cat) && r.status === 'running' && (
                          <button
                            onClick={() => onAction(r.id, 'stop')}
                            className="p-1.5 rounded-lg hover:bg-warning/10 text-text-secondary hover:text-warning transition-colors"
                            title="Stop"
                          >
                            <Square className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => onDelete(r.id)}
                          className="p-1.5 rounded-lg hover:bg-error/10 text-text-secondary hover:text-error transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
