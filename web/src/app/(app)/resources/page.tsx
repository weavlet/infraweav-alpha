'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Server, Plus, RefreshCw, Loader2 } from 'lucide-react';
import { useResources, useResourceAction, useDeleteResource, useSyncResources } from '@/hooks/use-resources';
import { ResourceTable } from '@/components/resources/resource-table';
import { toast } from 'sonner';

export default function ResourcesPage() {
  const { data: resources, isLoading } = useResources();
  const resourceAction = useResourceAction();
  const deleteResource = useDeleteResource();
  const syncResources = useSyncResources();
  const [actionLoading, setActionLoading] = useState<string>();

  const handleAction = async (id: string, action: 'start' | 'stop') => {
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

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this resource? This action cannot be undone.')) return;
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium">Resources</h2>
          <p className="text-sm text-text-secondary mt-1">
            Manage your cloud resources across all connections
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => syncResources.mutate()}
            disabled={syncResources.isPending}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-surface2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncResources.isPending ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <Link
            href="/resources/new"
            className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Resource
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-text-secondary" />
        </div>
      ) : resources && resources.length > 0 ? (
        <ResourceTable
          resources={resources}
          onAction={handleAction}
          onDelete={handleDelete}
          actionLoading={actionLoading}
        />
      ) : (
        <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-text-secondary">
          <Server className="h-10 w-10 mb-3 opacity-50" />
          <p className="text-sm">No resources yet</p>
          <p className="text-xs mt-1">Create a resource or connect a cloud provider first</p>
        </div>
      )}
    </div>
  );
}
