'use client';

import Link from 'next/link';
import { Cloud, Plus, Loader2 } from 'lucide-react';
import { useConnections, useDeleteConnection } from '@/hooks/use-connections';
import { ConnectionCard } from '@/components/connections/connection-card';
import { toast } from 'sonner';

export default function ConnectionsPage() {
  const { data: connections, isLoading } = useConnections();
  const deleteConnection = useDeleteConnection();

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to disconnect this cloud provider?')) return;
    try {
      await deleteConnection.mutateAsync(id);
      toast.success('Connection removed');
    } catch {
      toast.error('Failed to remove connection');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium">Cloud Connections</h2>
          <p className="text-sm text-text-secondary mt-1">
            Manage your connected cloud providers
          </p>
        </div>
        <Link
          href="/connections/new"
          className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Connection
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-text-secondary" />
        </div>
      ) : connections && connections.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {connections.map((conn) => (
            <ConnectionCard key={conn.id} connection={conn} onDelete={handleDelete} />
          ))}
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-text-secondary">
          <Cloud className="h-10 w-10 mb-3 opacity-50" />
          <p className="text-sm">No connections yet</p>
          <p className="text-xs mt-1">Connect your first cloud provider to get started</p>
        </div>
      )}
    </div>
  );
}
