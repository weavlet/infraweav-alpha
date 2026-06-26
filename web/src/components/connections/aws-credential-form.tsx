'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { useCreateConnection } from '@/hooks/use-connections';
import { toast } from 'sonner';

const AWS_REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'eu-west-1',
  'eu-west-2',
  'eu-central-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
  'ap-south-1',
  'sa-east-1',
  'ca-central-1',
];

export function AwsCredentialForm() {
  const router = useRouter();
  const createConnection = useCreateConnection();
  const [step, setStep] = useState<'form' | 'testing' | 'done'>('form');
  const [accessKeyId, setAccessKeyId] = useState('');
  const [secretAccessKey, setSecretAccessKey] = useState('');
  const [region, setRegion] = useState('us-east-1');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!accessKeyId.trim() || !secretAccessKey.trim()) return;
    setStep('testing');
    setError('');
    try {
      await createConnection.mutateAsync({
        displayName: (displayName.trim() || `AWS - ${region}`),
        provider: 'aws',
        credentials: {
          accessKeyId: accessKeyId.trim(),
          secretAccessKey: secretAccessKey.trim(),
          region,
        },
      });
      setStep('done');
      toast.success('Connection created successfully');
      setTimeout(() => router.push('/connections'), 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to connect. Check your IAM credentials.');
      setStep('form');
    }
  };

  if (step === 'done') {
    return (
      <div className="flex flex-col items-center py-12 text-success">
        <CheckCircle className="h-12 w-12 mb-4" />
        <p className="text-lg font-medium">Connected!</p>
        <p className="text-sm text-text-secondary mt-1">Redirecting to connections...</p>
      </div>
    );
  }

  if (step === 'testing') {
    return (
      <div className="flex flex-col items-center py-12">
        <Loader2 className="h-10 w-10 mb-4 animate-spin text-accent" />
        <p className="text-sm">Testing connection to AWS...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-2">Access Key ID</label>
        <input
          type="text"
          value={accessKeyId}
          onChange={(e) => setAccessKeyId(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="AKIA..."
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Secret Access Key</label>
        <input
          type="password"
          value={secretAccessKey}
          onChange={(e) => setSecretAccessKey(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="Enter your secret access key"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Default Region</label>
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
        >
          {AWS_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Display Name</label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder={`AWS - ${region}`}
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-error">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={!accessKeyId.trim() || !secretAccessKey.trim()}
        className="w-full px-4 py-2 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Connect
      </button>
    </div>
  );
}
