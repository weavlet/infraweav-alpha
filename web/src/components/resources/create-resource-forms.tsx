'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useConnections } from '@/hooks/use-connections';
import { useCreateResource } from '@/hooks/use-resources';
import { toast } from 'sonner';
import type { Connection } from '@/lib/types';

/* ── shared helpers ──────────────────────────────────────────────── */

const inputClass =
  'w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent';
const labelClass = 'block text-sm font-medium mb-2';

function ConnectionPicker({
  connections,
  value,
  onChange,
}: {
  connections: Connection[];
  value: string;
  onChange: (id: string) => void;
}) {
  const selected = connections.find((c) => c.id === value);
  return (
    <div>
      <label className={labelClass}>Connection</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        required
      >
        <option value="">Select a connection...</option>
        {connections.map((c) => (
          <option key={c.id} value={c.id}>
            {c.displayName} ({c.projectId})
          </option>
        ))}
      </select>
      {selected && (
        <p className="text-xs text-text-secondary mt-1">
          Provider: <span className="font-medium uppercase">{selected.provider}</span>
        </p>
      )}
    </div>
  );
}

function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className={labelClass}>Name</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        placeholder="my-resource"
        pattern="^[a-z][a-z0-9-]*$"
        required
      />
      <p className="text-xs text-text-secondary mt-1">Lowercase letters, numbers, and hyphens only</p>
    </div>
  );
}

function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full px-4 py-2.5 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {label}
    </button>
  );
}

function NoConnections() {
  return (
    <div className="text-center py-8 text-text-secondary">
      <p className="text-sm">No active connections found.</p>
      <p className="text-xs mt-1">Connect a cloud provider first to create resources.</p>
    </div>
  );
}

/* ── Database ────────────────────────────────────────────────────── */

export function CreateDatabaseForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    engine: 'postgres',
    version: '15',
    tier: 'db-f1-micro',
    storageSizeGb: 10,
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'database',
        engine: form.engine,
        version: form.version,
        tier: form.tier,
        storageSizeGb: form.storageSizeGb,
      });
      toast.success(`Database "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create database');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Engine</label>
          <select value={form.engine} onChange={(e) => setForm((f) => ({ ...f, engine: e.target.value }))} className={inputClass}>
            <option value="postgres">PostgreSQL</option>
            <option value="mysql">MySQL</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Version</label>
          <input type="text" value={form.version} onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))} className={inputClass} placeholder="15" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Tier / Instance Class</label>
          <input type="text" value={form.tier} onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value }))} className={inputClass} placeholder="db-f1-micro" />
        </div>
        <div>
          <label className={labelClass}>Storage Size (GB)</label>
          <input type="number" value={form.storageSizeGb} onChange={(e) => setForm((f) => ({ ...f, storageSizeGb: parseInt(e.target.value) || 10 }))} min={10} max={1000} className={inputClass} />
        </div>
      </div>

      <SubmitButton loading={createResource.isPending} label="Create Database" />
    </form>
  );
}

/* ── Storage ─────────────────────────────────────────────────────── */

export function CreateStorageForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    location: 'us-central1',
    storageClass: 'STANDARD',
    versioning: false,
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'storage',
        location: form.location,
        storageClass: form.storageClass,
        versioning: form.versioning,
      });
      toast.success(`Storage bucket "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create storage bucket');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Location</label>
          <input type="text" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className={inputClass} placeholder="us-central1" />
        </div>
        <div>
          <label className={labelClass}>Storage Class</label>
          <select value={form.storageClass} onChange={(e) => setForm((f) => ({ ...f, storageClass: e.target.value }))} className={inputClass}>
            <option value="STANDARD">Standard</option>
            <option value="NEARLINE">Nearline</option>
            <option value="COLDLINE">Coldline</option>
            <option value="ARCHIVE">Archive</option>
          </select>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={form.versioning}
          onChange={(e) => setForm((f) => ({ ...f, versioning: e.target.checked }))}
          className="rounded border-border"
        />
        Enable versioning
      </label>

      <SubmitButton loading={createResource.isPending} label="Create Storage Bucket" />
    </form>
  );
}

/* ── Networking ──────────────────────────────────────────────────── */

export function CreateNetworkForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    cidrBlock: '10.0.0.0/16',
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'networking',
        cidrBlock: form.cidrBlock,
      });
      toast.success(`Network "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create network');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div>
        <label className={labelClass}>CIDR Block</label>
        <input type="text" value={form.cidrBlock} onChange={(e) => setForm((f) => ({ ...f, cidrBlock: e.target.value }))} className={inputClass} placeholder="10.0.0.0/16" required />
      </div>

      <SubmitButton loading={createResource.isPending} label="Create Network" />
    </form>
  );
}

/* ── Containers ──────────────────────────────────────────────────── */

export function CreateContainerForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    mode: 'cloud-run',
    image: '',
    port: 8080,
    nodeCount: 1,
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'containers',
        mode: form.mode,
        image: form.image,
        port: form.port,
        nodeCount: form.nodeCount,
      });
      toast.success(`Container "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create container');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div>
        <label className={labelClass}>Mode</label>
        <select value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))} className={inputClass}>
          <option value="cloud-run">Cloud Run</option>
          <option value="gke">GKE</option>
          <option value="ecs">ECS</option>
          <option value="eks">EKS</option>
          <option value="aks">AKS</option>
        </select>
      </div>

      <div>
        <label className={labelClass}>Container Image</label>
        <input type="text" value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} className={inputClass} placeholder="gcr.io/my-project/my-image:latest" required />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Port</label>
          <input type="number" value={form.port} onChange={(e) => setForm((f) => ({ ...f, port: parseInt(e.target.value) || 8080 }))} min={1} max={65535} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Node Count</label>
          <input type="number" value={form.nodeCount} onChange={(e) => setForm((f) => ({ ...f, nodeCount: parseInt(e.target.value) || 1 }))} min={1} max={100} className={inputClass} />
        </div>
      </div>

      <SubmitButton loading={createResource.isPending} label="Create Container" />
    </form>
  );
}

/* ── Serverless ──────────────────────────────────────────────────── */

export function CreateServerlessForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    runtime: 'nodejs20',
    entryPoint: 'handler',
    trigger: 'http',
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'serverless',
        runtime: form.runtime,
        entryPoint: form.entryPoint,
        trigger: form.trigger,
      });
      toast.success(`Function "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create serverless function');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div>
        <label className={labelClass}>Runtime</label>
        <select value={form.runtime} onChange={(e) => setForm((f) => ({ ...f, runtime: e.target.value }))} className={inputClass}>
          <option value="nodejs20">Node.js 20</option>
          <option value="nodejs18">Node.js 18</option>
          <option value="python312">Python 3.12</option>
          <option value="python311">Python 3.11</option>
          <option value="go122">Go 1.22</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Entry Point / Handler</label>
          <input type="text" value={form.entryPoint} onChange={(e) => setForm((f) => ({ ...f, entryPoint: e.target.value }))} className={inputClass} placeholder="handler" required />
        </div>
        <div>
          <label className={labelClass}>Trigger</label>
          <select value={form.trigger} onChange={(e) => setForm((f) => ({ ...f, trigger: e.target.value }))} className={inputClass}>
            <option value="http">HTTP</option>
            <option value="pubsub">Pub/Sub</option>
            <option value="storage">Storage</option>
            <option value="schedule">Schedule</option>
          </select>
        </div>
      </div>

      <SubmitButton loading={createResource.isPending} label="Create Function" />
    </form>
  );
}

/* ── Queues ──────────────────────────────────────────────────────── */

export function CreateQueueForm() {
  const router = useRouter();
  const { data: connections } = useConnections();
  const createResource = useCreateResource();

  const [form, setForm] = useState({
    connectionId: '',
    name: '',
    queueType: 'pubsub',
    fifo: false,
  });

  const active = connections?.filter((c) => c.status === 'active') || [];
  if (active.length === 0) return <NoConnections />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createResource.mutateAsync({
        connectionId: form.connectionId,
        name: form.name,
        category: 'queues',
        queueType: form.queueType,
        fifo: form.fifo,
      });
      toast.success(`Queue "${form.name}" created`);
      router.push('/resources');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create queue');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ConnectionPicker connections={active} value={form.connectionId} onChange={(v) => setForm((f) => ({ ...f, connectionId: v }))} />
      <NameField value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />

      <div>
        <label className={labelClass}>Type</label>
        <select value={form.queueType} onChange={(e) => setForm((f) => ({ ...f, queueType: e.target.value }))} className={inputClass}>
          <option value="pubsub">Pub/Sub</option>
          <option value="sqs">SQS</option>
          <option value="sns">SNS</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={form.fifo}
          onChange={(e) => setForm((f) => ({ ...f, fifo: e.target.checked }))}
          className="rounded border-border"
        />
        FIFO (ordered delivery)
      </label>

      <SubmitButton loading={createResource.isPending} label="Create Queue" />
    </form>
  );
}
