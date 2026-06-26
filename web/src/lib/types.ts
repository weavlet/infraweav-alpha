export type CloudProvider = 'gcp' | 'aws' | 'azure';
export type ResourceCategory = 'vm' | 'database' | 'networking' | 'storage' | 'containers' | 'serverless' | 'queues';

export interface Connection {
  id: string;
  provider: string;
  projectId: string;
  displayName: string;
  status: string;
  providerConfig: { defaultRegion?: string; resourceGroup?: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Resource {
  id: string;
  connectionId: string;
  providerResourceId: string;
  type: string; // ResourceCategory
  name: string;
  status: string;
  region: string;
  zone: string;
  machineType: string;
  metadata: Record<string, unknown> | null;
  outputs: {
    providerResourceId?: string;
    status?: string;
    endpoints?: Record<string, string>;
    providerMetadata?: Record<string, unknown>;
  } | null;
  pulumiStack: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillingInfo {
  billingEnabled: boolean;
  billingAccountName?: string;
}

export interface ActivityLog {
  id: string;
  connectionId: string | null;
  resourceId: string | null;
  action: string;
  actor: string;
  status: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ApiKeyCreateResponse {
  id: string;
  name: string;
  key: string;
  keyPrefix: string;
}
