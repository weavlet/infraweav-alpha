import type { CloudProvider, ResourceCategory } from '../providers/types.js';

export interface CreateConnectionInput {
  displayName: string;
  provider: CloudProvider;
  credentials: Record<string, unknown>;
  providerConfig?: {
    defaultRegion?: string;
    resourceGroup?: string;
  };
}

export interface CreateResourceInput {
  connectionId: string;
  name: string;
  category?: ResourceCategory;
  region?: string;
  // VM fields
  zone?: string;
  machineType?: string;
  imageFamily?: string;
  imageProject?: string;
  diskSizeGb?: number;
  tags?: string[];
  sshPublicKey?: string;
  startupScript?: string;
  instanceType?: string;
  ami?: string;
  volumeSizeGb?: number;
  vmSize?: string;
  // Database fields
  engine?: string;
  version?: string;
  tier?: string;
  storageSizeGb?: number;
  highAvailability?: boolean;
  dbName?: string;
  masterUsername?: string;
  masterPassword?: string;
  // Networking fields
  cidrBlock?: string;
  subnets?: Record<string, unknown>[];
  allowedPorts?: number[];
  // Storage fields
  location?: string;
  storageClass?: string;
  publicAccess?: boolean;
  versioning?: boolean;
  // Container fields
  mode?: string;
  nodeCount?: number;
  image?: string;
  port?: number;
  // Serverless fields
  runtime?: string;
  entryPoint?: string;
  handler?: string;
  trigger?: string;
  // Queue fields
  type?: string;
  fifo?: boolean;
  messageRetentionDuration?: string;
  createSubscription?: boolean;
  subscriptionName?: string;
}

// Backward-compatible aliases
export type CreateVMInput = CreateResourceInput;

export interface ResourceActionInput {
  action: 'start' | 'stop' | 'restart' | 'scale';
  scaleConfig?: Record<string, unknown>;
}

// Backward-compatible alias
export type VMActionInput = ResourceActionInput;

export interface DeployInput {
  connectionId: string;
  appName: string;
  gitRepoUrl?: string;
  localPath?: string;
  branch?: string;
  port?: number;
  envVars?: Record<string, string>;
  machineType?: string;
  zone?: string;
}

export interface ActivityLogEntry {
  connectionId?: string;
  resourceId?: string;
  action: string;
  actor: string;
  status: 'success' | 'failed' | 'in_progress';
  message?: string;
  metadata?: Record<string, unknown>;
}
