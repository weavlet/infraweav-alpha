'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { useCreateConnection } from '@/hooks/use-connections';
import { toast } from 'sonner';

export function AzureCredentialForm() {
  const router = useRouter();
  const createConnection = useCreateConnection();
  const [step, setStep] = useState<'form' | 'testing' | 'done'>('form');
  const [tenantId, setTenantId] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [subscriptionId, setSubscriptionId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!tenantId.trim() || !clientId.trim() || !clientSecret.trim() || !subscriptionId.trim()) return;
    setStep('testing');
    setError('');
    try {
      await createConnection.mutateAsync({
        displayName: (displayName.trim() || `Azure - ${subscriptionId.slice(0, 8)}`),
        provider: 'azure',
        credentials: {
          tenantId: tenantId.trim(),
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
          subscriptionId: subscriptionId.trim(),
        },
      });
      setStep('done');
      toast.success('Connection created successfully');
      setTimeout(() => router.push('/connections'), 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to connect. Check your service principal credentials.');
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
        <p className="text-sm">Testing connection to Azure...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-2">Tenant ID</label>
        <input
          type="text"
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Client ID</label>
        <input
          type="text"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Client Secret</label>
        <input
          type="password"
          value={clientSecret}
          onChange={(e) => setClientSecret(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="Enter your client secret"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Subscription ID</label>
        <input
          type="text"
          value={subscriptionId}
          onChange={(e) => setSubscriptionId(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Display Name</label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
          placeholder={subscriptionId ? `Azure - ${subscriptionId.slice(0, 8)}` : 'Azure - ...'}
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
        disabled={!tenantId.trim() || !clientId.trim() || !clientSecret.trim() || !subscriptionId.trim()}
        className="w-full px-4 py-2 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Connect
      </button>
    </div>
  );
}
