'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useConnections } from '@/hooks/use-connections';
import { useCreateResource } from '@/hooks/use-resources';
import { toast } from 'sonner';

const ZONES = [
  'us-central1-a',
  'us-central1-b',
  'us-east1-b',
  'us-west1-a',
  'europe-west1-b',
  'asia-east1-a',
];

const MACHINE_TYPES = [
  'e2-micro',
  'e2-small',
  'e2-medium',
  'e2-standard-2',
  'e2-standard-4',
  'n1-standard-1',
];

const IMAGES = [
  { family: 'ubuntu-2204-lts', project: 'ubuntu-os-cloud', label: 'Ubuntu 22.04 LTS' },
  { family: 'ubuntu-2404-lts-amd64', project: 'ubuntu-os-cloud', label: 'Ubuntu 24.04 LTS' },
  { family: 'debian-12', project: 'debian-cloud', label: 'Debian 12' },
];

export function CreateVMForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    zone: 'us-central1-a',
    machineType: 'e2-micro',
    imageIdx: 0,
    diskSizeGb: 20,
  });

  const activeConnections = connections?.filter((c) => c.status === 'active') || [];
  const selectedConnection = activeConnections.find((c) => c.id === form.connectionId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.connectionId || !form.name) return;

    const image = IMAGES[form.imageIdx];
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'vm',
        zone: form.zone,
        machineType: form.machineType,
        imageFamily: image.family,
        imageProject: image.project,
        diskSizeGb: form.diskSizeGb,
      });
      toast.success(`VM "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create VM');
    }
  };

  if (activeConnections.length === 0) {
    return (
      <div className="text-center py-8 text-text-secondary">
        <p className="text-sm">No active connections found.</p>
        <p className="text-xs mt-1">Connect a cloud provider first to create resources.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium mb-2">Connection</label>
        <select
          value={form.connectionId}
          onChange={(e) => setForm((f) => ({ ...f, connectionId: e.target.value }))}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          required
        >
          <option value="">Select a connection...</option>
          {activeConnections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.displayName} ({c.projectId})
            </option>
          ))}
        </select>
        {selectedConnection && (
          <p className="text-xs text-text-secondary mt-1">
            Provider: <span className="font-medium uppercase">{selectedConnection.provider}</span>
          </p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">VM Name</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="my-vm"
          pattern="^[a-z][a-z0-9-]*$"
          required
        />
        <p className="text-xs text-text-secondary mt-1">Lowercase letters, numbers, and hyphens only</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Zone</label>
          <select
            value={form.zone}
            onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Machine Type</label>
          <select
            value={form.machineType}
            onChange={(e) => setForm((f) => ({ ...f, machineType: e.target.value }))}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          >
            {MACHINE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Boot Image</label>
          <select
            value={form.imageIdx}
            onChange={(e) => setForm((f) => ({ ...f, imageIdx: parseInt(e.target.value) }))}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          >
            {IMAGES.map((img, i) => (
              <option key={i} value={i}>{img.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Disk Size (GB)</label>
          <input
            type="number"
            value={form.diskSizeGb}
            onChange={(e) => setForm((f) => ({ ...f, diskSizeGb: parseInt(e.target.value) || 20 }))}
            min={10}
            max={500}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={createResource.isPending}
        className="w-full px-4 py-2.5 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {createResource.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        Create VM
      </button>
    </form>
  );
}
