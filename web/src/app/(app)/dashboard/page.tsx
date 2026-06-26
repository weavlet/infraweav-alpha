'use client';

import Link from 'next/link';
import {
  Cloud,
  Server,
  Activity as ActivityIcon,
  DollarSign,
  Plus,
  Loader2,
} from 'lucide-react';
import { useConnections } from '@/hooks/use-connections';
import { useResources } from '@/hooks/use-resources';
import { useActivity } from '@/hooks/use-activity';
import { ConnectionCard } from '@/components/connections/connection-card';
import { ResourceTable } from '@/components/resources/resource-table';
import { ActivityTimeline } from '@/components/activity/activity-timeline';
import { useResourceAction, useDeleteResource } from '@/hooks/use-resources';
import { useDeleteConnection } from '@/hooks/use-connections';
import { toast } from 'sonner';
import { useState } from 'react';

export default function DashboardPage() {
  const { data: connections, isLoading: connLoading } = useConnections();
  const { data: resources, isLoading: resLoading } = useResources();
  const { data: activity } = useActivity({ limit: 10 });
  const resourceAction = useResourceAction();
  const deleteResource = useDeleteResource();
  const deleteConnection = useDeleteConnection();
  const [actionLoading, setActionLoading] = useState<string>();

  const handleResourceAction = async (id: string, action: 'start' | 'stop') => {
    setActionLoading(id);
    try {
      await resourceAction.mutateAsync({ id, action });
      toast.success(`Resource ${action === 'start' ? 'started' : 'stopped'}`);
    } catch {
      toast.error(`Failed to ${action} resource`);
    } finally {
      setActionLoading(undefined);
    }
  };

  const handleResourceDelete = async (id: string) => {
    if (!confirm('Delete this resource?')) return;
    setActionLoading(id);
    try {
      await deleteResource.mutateAsync(id);
      toast.success('Resource deleted');
    } catch {
      toast.error('Failed to delete resource');
    } finally {
      setActionLoading(undefined);
    }
  };

  const handleConnDelete = async (id: string) => {
    if (!confirm('Disconnect this cloud provider?')) return;
    try {
      await deleteConnection.mutateAsync(id);
      toast.success('Connection removed');
    } catch {
      toast.error('Failed to remove connection');
    }
  };

  const isLoading = connLoading || resLoading;

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard icon={Cloud} label="Connections" value={String(connections?.length ?? 0)} />
        <StatCard icon={Server} label="Resources" value={String(resources?.length ?? 0)} />
        <StatCard
          icon={DollarSign}
          label="Active Resources"
          value={String(resources?.filter((r) => r.status === 'running' || r.status === 'active').length ?? 0)}
        />
        <StatCard icon={ActivityIcon} label="Recent Actions" value={String(activity?.length ?? 0)} />
      </div>

      {/* Connections */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-text-secondary">Connections</h2>
          <Link
            href="/connections/new"
            className="flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover transition-colors"
          >
            <Plus className="h-3 w-3" />
            Add
          </Link>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-text-secondary" />
          </div>
        ) : connections && connections.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {connections.map((conn) => (
              <ConnectionCard key={conn.id} connection={conn} onDelete={handleConnDelete} />
            ))}
          </div>
        ) : (
          <Link
            href="/connections/new"
            className="block bg-surface rounded-xl border border-dashed border-border p-8 text-center hover:border-accent/50 transition-colors"
          >
            <Cloud className="h-8 w-8 mx-auto mb-2 text-text-secondary opacity-50" />
            <p className="text-sm text-text-secondary">Connect your first cloud provider</p>
          </Link>
        )}
      </div>

      {/* Resources */}
      {resources && resources.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-text-secondary">Resources</h2>
            <Link
              href="/resources"
              className="text-xs text-accent hover:text-accent-hover transition-colors"
            >
              View all
            </Link>
          </div>
          <ResourceTable
            resources={resources.slice(0, 5)}
            onAction={handleResourceAction}
            onDelete={handleResourceDelete}
            actionLoading={actionLoading}
          />
        </div>
      )}

      {/* Recent Activity */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-text-secondary">Recent Activity</h2>
          <Link
            href="/activity"
            className="text-xs text-accent hover:text-accent-hover transition-colors"
          >
            View all
          </Link>
        </div>
        {activity && activity.length > 0 ? (
          <div className="bg-surface rounded-xl border border-border py-2">
            <ActivityTimeline logs={activity} />
          </div>
        ) : (
          <div className="bg-surface rounded-xl border border-border p-8 flex flex-col items-center justify-center text-text-secondary">
            <ActivityIcon className="h-8 w-8 mb-2 opacity-50" />
            <p className="text-sm">No activity yet</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-surface rounded-xl border border-border p-4">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-accent/10">
          <Icon className="h-4 w-4 text-accent" />
        </div>
        <div>
          <p className="text-xs text-text-secondary">{label}</p>
          <p className="text-xl font-semibold">{value}</p>
        </div>
      </div>
    </div>
  );
}
