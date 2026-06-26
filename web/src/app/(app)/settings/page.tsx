'use client';

import { useState } from 'react';
import { Key, Trash2, Copy, Loader2 } from 'lucide-react';
import { useApiKeys, useCreateApiKey, useDeleteApiKey } from '@/hooks/use-api-keys';
import { toast } from 'sonner';
import { timeAgo } from '@/lib/utils';

export default function SettingsPage() {
  const { data: apiKeys, isLoading } = useApiKeys();
  const createApiKey = useCreateApiKey();
  const deleteApiKey = useDeleteApiKey();
  const [newKeyName, setNewKeyName] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newKeyName.trim()) return;
    try {
      const result = await createApiKey.mutateAsync(newKeyName.trim());
      setRevealedKey(result.key);
      setNewKeyName('');
      toast.success('API key created');
    } catch {
      toast.error('Failed to create API key');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this API key? Any services using it will lose access.')) return;
    try {
      await deleteApiKey.mutateAsync(id);
      toast.success('API key deleted');
    } catch {
      toast.error('Failed to delete API key');
    }
  };

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-lg font-medium">Settings</h2>
        <p className="text-sm text-text-secondary mt-1">
          Manage API keys and configuration
        </p>
      </div>

      {/* Create API Key */}
      <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
        <h3 className="text-sm font-medium">API Keys</h3>
        <p className="text-xs text-text-secondary">
          API keys are used by the CLI and MCP server to authenticate with InfraWeave.
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Key name (e.g., cli, cursor-mcp)"
            className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          />
          <button
            onClick={handleCreate}
            disabled={createApiKey.isPending || !newKeyName.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {createApiKey.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Key className="h-4 w-4" />
            )}
            Generate
          </button>
        </div>

        {/* Revealed key (shown once) */}
        {revealedKey && (
          <div className="bg-background border border-accent/30 rounded-lg p-4 space-y-2">
            <p className="text-xs font-medium text-accent">Copy this key now. It won't be shown again.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs font-mono bg-surface2 px-3 py-2 rounded overflow-x-auto">
                {revealedKey}
              </code>
              <button
                onClick={() => copyKey(revealedKey)}
                className="p-2 hover:bg-surface2 rounded-lg transition-colors"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={() => setRevealedKey(null)}
              className="text-xs text-text-secondary hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Existing keys */}
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-text-secondary" />
          </div>
        ) : apiKeys && apiKeys.length > 0 ? (
          <div className="space-y-2">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="flex items-center justify-between px-3 py-2.5 bg-background rounded-lg border border-border"
              >
                <div className="flex items-center gap-3">
                  <Key className="h-4 w-4 text-text-secondary" />
                  <div>
                    <p className="text-sm font-medium">{key.name}</p>
                    <p className="text-xs text-text-secondary font-mono">
                      {key.keyPrefix}... &middot; Created {timeAgo(key.createdAt)}
                      {key.lastUsedAt && ` &middot; Last used ${timeAgo(key.lastUsedAt)}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(key.id)}
                  className="p-1.5 rounded-lg hover:bg-error/10 text-text-secondary hover:text-error transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-4 text-sm text-text-secondary">No API keys yet</p>
        )}
      </div>
    </div>
  );
}
