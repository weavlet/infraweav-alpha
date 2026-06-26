'use client';

import { useState } from 'react';
import {
  Server,
  Database,
  HardDrive,
  Network,
  Container,
  Zap,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CreateVMForm } from '@/components/resources/create-vm-form';
import {
  CreateDatabaseForm,
  CreateStorageForm,
  CreateNetworkForm,
  CreateContainerForm,
  CreateServerlessForm,
  CreateQueueForm,
} from '@/components/resources/create-resource-forms';
import type { ResourceCategory } from '@/lib/types';

const RESOURCE_TYPES: {
  key: ResourceCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'vm', label: 'VM', description: 'Virtual machines', icon: Server },
  { key: 'database', label: 'Database', description: 'Managed databases', icon: Database },
  { key: 'storage', label: 'Storage', description: 'Object storage buckets', icon: HardDrive },
  { key: 'networking', label: 'Networking', description: 'VPCs and subnets', icon: Network },
  { key: 'containers', label: 'Containers', description: 'Container workloads', icon: Container },
  { key: 'serverless', label: 'Serverless', description: 'Functions and triggers', icon: Zap },
  { key: 'queues', label: 'Queues', description: 'Message queues', icon: MessageSquare },
];

const FORMS: Record<ResourceCategory, React.ComponentType> = {
  vm: CreateVMForm,
  database: CreateDatabaseForm,
  storage: CreateStorageForm,
  networking: CreateNetworkForm,
  containers: CreateContainerForm,
  serverless: CreateServerlessForm,
  queues: CreateQueueForm,
};

export default function NewResourcePage() {
  const [selected, setSelected] = useState<ResourceCategory>('vm');
  const FormComponent = FORMS[selected];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-lg font-medium">Create Resource</h2>
        <p className="text-sm text-text-secondary mt-1">
          Provision a new resource on your connected cloud
        </p>
      </div>

      {/* Resource type selector */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {RESOURCE_TYPES.map(({ key, label, description, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setSelected(key)}
            className={cn(
              'flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-colors',
              selected === key
                ? 'border-accent bg-accent/5'
                : 'border-border bg-surface hover:bg-surface2/50'
            )}
          >
            <Icon className={cn('h-5 w-5', selected === key ? 'text-accent' : 'text-text-secondary')} />
            <span className="text-sm font-medium">{label}</span>
            <span className="text-[10px] text-text-secondary leading-tight">{description}</span>
          </button>
        ))}
      </div>

      {/* Form */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <FormComponent />
      </div>
    </div>
  );
}
