'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { useCreateConnection } from '@/hooks/use-connections';
import { toast } from 'sonner';

export function GcpCredentialForm() {
  const router = useRouter();
  const createConnection = useCreateConnection();
  const [step, setStep] = useState<'upload' | 'name' | 'testing' | 'done'>('upload');
  const [credentials, setCredentials] = useState<Record<string, unknown> | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState('');

  const parseJson = useCallback((text: string) => {
    try {
      const parsed = JSON.parse(text);
      if (parsed.type !== 'service_account') {
        setError('Invalid key: must be a service account key (type: "service_account")');
        return;
      }
      if (!parsed.project_id) {
        setError('Invalid key: missing project_id');
        return;
      }
      setCredentials(parsed);
      setDisplayName(parsed.project_id);
      setError('');
      setStep('name');
    } catch {
      setError('Invalid JSON. Please paste a valid service account key.');
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = () => parseJson(reader.result as string);
        reader.readAsText(file);
      }
    },
    [parseJson]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = () => parseJson(reader.result as string);
        reader.readAsText(file);
      }
    },
    [parseJson]
  );

  const handleSubmit = async () => {
    if (!credentials || !displayName.trim()) return;
    setStep('testing');
    try {
      await createConnection.mutateAsync({
        displayName: displayName.trim(),
        provider: 'gcp',
        credentials,
      });
      setStep('done');
      toast.success('Connection created successfully');
      setTimeout(() => router.push('/connections'), 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to connect. Check your service account key.');
      setStep('name');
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
        <p className="text-sm">Testing connection to GCP...</p>
      </div>
    );
  }

  if (step === 'name') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-success">
          <CheckCircle className="h-4 w-4" />
          Service account key validated (project: {(credentials as any)?.project_id})
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Display Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-accent"
            placeholder="My GCP Project"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm text-error">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={() => {
              setStep('upload');
              setCredentials(null);
              setError('');
            }}
            className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-surface2 transition-colors"
          >
            Back
          </button>
          <button
            onClick={handleSubmit}
            disabled={!displayName.trim()}
            className="px-4 py-2 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Connect
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed border-border rounded-lg p-8 text-center text-text-secondary hover:border-accent/50 transition-colors cursor-pointer relative"
      >
        <input
          type="file"
          accept=".json"
          onChange={handleFileInput}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
        <Upload className="h-8 w-8 mx-auto mb-3 opacity-50" />
        <p className="text-sm">Drag and drop your JSON key file here</p>
        <p className="text-xs mt-1">or click to browse</p>
      </div>

      <div className="text-center text-xs text-text-secondary">or paste JSON below</div>

      <textarea
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        placeholder='{"type": "service_account", "project_id": "...", ...}'
        className="w-full h-32 px-3 py-2 bg-background border border-border rounded-lg text-sm font-mono focus:outline-none focus:border-accent resize-none"
      />

      {error && (
        <div className="flex items-center gap-2 text-sm text-error">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <button
        onClick={() => parseJson(jsonText)}
        disabled={!jsonText.trim()}
        className="w-full px-4 py-2 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Validate Key
      </button>
    </div>
  );
}
