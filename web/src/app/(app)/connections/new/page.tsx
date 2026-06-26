'use client';

import { useState } from 'react';
import { Cloud } from 'lucide-react';
import { GcpCredentialForm } from '@/components/connections/gcp-credential-form';
import { AwsCredentialForm } from '@/components/connections/aws-credential-form';
import { AzureCredentialForm } from '@/components/connections/azure-credential-form';

type Provider = 'gcp' | 'aws' | 'azure';

const providers = [
  { id: 'gcp' as const, name: 'Google Cloud', description: 'Service account key' },
  { id: 'aws' as const, name: 'AWS', description: 'IAM access keys' },
  { id: 'azure' as const, name: 'Azure', description: 'Service principal' },
];

export default function NewConnectionPage() {
  const [selected, setSelected] = useState<Provider>('gcp');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-lg font-medium">Add Connection</h2>
        <p className="text-sm text-text-secondary mt-1">
          Connect a cloud provider to InfraWeave
        </p>
      </div>

      {/* Provider selection */}
      <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
        <h3 className="text-sm font-medium text-text-secondary">Select Provider</h3>
        <div className="grid grid-cols-3 gap-3">
          {providers.map((provider) => (
            <div
              key={provider.id}
              onClick={() => setSelected(provider.id)}
              className={`p-4 rounded-lg flex flex-col items-center gap-2 cursor-pointer transition-colors ${
                selected === provider.id
                  ? 'border-2 border-accent bg-accent/5'
                  : 'border border-border hover:border-accent/30'
              }`}
            >
              <Cloud
                className={`h-6 w-6 ${selected === provider.id ? 'text-accent' : ''}`}
              />
              <span className="text-sm font-medium">{provider.name}</span>
              <span className="text-xs text-text-secondary">{provider.description}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Credential form */}
      <div className="bg-surface rounded-xl border border-border p-6">
        {selected === 'gcp' && (
          <>
            <h3 className="text-sm font-medium text-text-secondary mb-4">Service Account Key</h3>
            <p className="text-xs text-text-secondary mb-4">
              Upload your GCP service account key JSON file or paste the contents below.
            </p>
            <GcpCredentialForm />
          </>
        )}
        {selected === 'aws' && (
          <>
            <h3 className="text-sm font-medium text-text-secondary mb-4">IAM Access Keys</h3>
            <p className="text-xs text-text-secondary mb-4">
              Enter your AWS IAM access key credentials.
            </p>
            <AwsCredentialForm />
          </>
        )}
        {selected === 'azure' && (
          <>
            <h3 className="text-sm font-medium text-text-secondary mb-4">Service Principal</h3>
            <p className="text-xs text-text-secondary mb-4">
              Enter your Azure service principal credentials.
            </p>
            <AzureCredentialForm />
          </>
        )}
      </div>
    </div>
  );
}
