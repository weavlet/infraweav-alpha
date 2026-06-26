import type * as pulumi from '@pulumi/pulumi';

// ---------------------------------------------------------------------------
// Core enums
// ---------------------------------------------------------------------------

export type CloudProvider = 'gcp' | 'aws' | 'azure';

export type ResourceCategory =
  | 'vm'
  | 'database'
  | 'networking'
  | 'storage'
  | 'containers'
  | 'serverless'
  | 'queues';

// ---------------------------------------------------------------------------
// Base config — every resource creation request shares these fields
// ---------------------------------------------------------------------------

export interface BaseResourceConfig {
  name: string;
  connectionId: string;
  provider: CloudProvider;
  category: ResourceCategory;
  region: string;
}

// ---------------------------------------------------------------------------
// GCP configs
// ---------------------------------------------------------------------------

export interface GcpVmConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'vm';
  zone: string;
  machineType: string;
  imageFamily: string;
  imageProject: string;
  diskSizeGb: number;
  tags?: string[];
  sshPublicKey?: string;
  startupScript?: string;
}

export interface GcpDatabaseConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'database';
  engine: 'postgres' | 'mysql';
  version: string;
  tier: string;
  storageSizeGb: number;
  highAvailability?: boolean;
}

export interface GcpNetworkingConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'networking';
  cidrBlock: string;
  subnets: { name: string; cidr: string; region: string }[];
  allowedPorts?: number[];
}

export interface GcpStorageConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'storage';
  location: string;
  storageClass: 'STANDARD' | 'NEARLINE' | 'COLDLINE' | 'ARCHIVE';
  publicAccess?: boolean;
  versioning?: boolean;
}

export interface GcpContainersConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'containers';
  mode: 'gke' | 'cloud-run';
  // GKE
  nodeCount?: number;
  machineType?: string;
  // Cloud Run
  image?: string;
  port?: number;
  minInstances?: number;
  maxInstances?: number;
  memory?: string;
  cpu?: string;
}

export interface GcpServerlessConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'serverless';
  runtime: string;
  entryPoint: string;
  sourceUrl?: string;
  memory?: string;
  timeout?: number;
  trigger: 'http' | 'pubsub' | 'storage';
  triggerResource?: string;
}

export interface GcpQueuesConfig extends BaseResourceConfig {
  provider: 'gcp';
  category: 'queues';
  messageRetentionDuration?: string;
  ackDeadlineSeconds?: number;
  createSubscription?: boolean;
  subscriptionName?: string;
}

// ---------------------------------------------------------------------------
// AWS configs
// ---------------------------------------------------------------------------

export interface AwsVmConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'vm';
  instanceType: string;
  ami?: string;
  volumeSizeGb: number;
  keyPairName?: string;
  subnetId?: string;
}

export interface AwsDatabaseConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'database';
  engine: 'postgres' | 'mysql' | 'mariadb';
  engineVersion: string;
  instanceClass: string;
  allocatedStorageGb: number;
  multiAz?: boolean;
  dbName: string;
  masterUsername: string;
  masterPassword: string;
}

export interface AwsNetworkingConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'networking';
  cidrBlock: string;
  subnets: { cidr: string; az: string; public: boolean }[];
  enableNatGateway?: boolean;
}

export interface AwsStorageConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'storage';
  acl?: 'private' | 'public-read';
  versioning?: boolean;
  encryption?: boolean;
}

export interface AwsContainersConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'containers';
  mode: 'ecs' | 'eks';
  // ECS
  image?: string;
  cpu?: number;
  memory?: number;
  desiredCount?: number;
  // EKS
  nodeInstanceType?: string;
  nodeCount?: number;
}

export interface AwsServerlessConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'serverless';
  runtime: string;
  handler: string;
  codeS3Bucket?: string;
  codeS3Key?: string;
  memorySize?: number;
  timeout?: number;
  environment?: Record<string, string>;
}

export interface AwsQueuesConfig extends BaseResourceConfig {
  provider: 'aws';
  category: 'queues';
  type: 'sqs' | 'sns';
  fifo?: boolean;
  visibilityTimeoutSeconds?: number;
  messageRetentionSeconds?: number;
}

// ---------------------------------------------------------------------------
// Azure configs
// ---------------------------------------------------------------------------

export interface AzureVmConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'vm';
  vmSize: string;
  imagePublisher: string;
  imageOffer: string;
  imageSku: string;
  osDiskSizeGb: number;
  adminUsername: string;
  adminPassword?: string;
  sshPublicKey?: string;
}

export interface AzureDatabaseConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'database';
  engine: 'postgres' | 'mysql' | 'cosmosdb';
  skuName: string;
  storageSizeGb: number;
  version?: string;
  adminUsername: string;
  adminPassword: string;
}

export interface AzureNetworkingConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'networking';
  addressSpace: string;
  subnets: { name: string; addressPrefix: string }[];
}

export interface AzureStorageConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'storage';
  kind: 'StorageV2' | 'BlobStorage';
  skuName: 'Standard_LRS' | 'Standard_GRS' | 'Standard_ZRS';
  containerName?: string;
  publicAccess?: boolean;
}

export interface AzureContainersConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'containers';
  mode: 'aks';
  nodeCount: number;
  vmSize: string;
  kubernetesVersion?: string;
}

export interface AzureServerlessConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'serverless';
  runtime: string;
  runtimeVersion: string;
  storageAccountName?: string;
}

export interface AzureQueuesConfig extends BaseResourceConfig {
  provider: 'azure';
  category: 'queues';
  skuName: 'Basic' | 'Standard' | 'Premium';
  maxSizeInMegabytes?: number;
}

// ---------------------------------------------------------------------------
// Discriminated union of all configs
// ---------------------------------------------------------------------------

export type ResourceConfig =
  // GCP
  | GcpVmConfig
  | GcpDatabaseConfig
  | GcpNetworkingConfig
  | GcpStorageConfig
  | GcpContainersConfig
  | GcpServerlessConfig
  | GcpQueuesConfig
  // AWS
  | AwsVmConfig
  | AwsDatabaseConfig
  | AwsNetworkingConfig
  | AwsStorageConfig
  | AwsContainersConfig
  | AwsServerlessConfig
  | AwsQueuesConfig
  // Azure
  | AzureVmConfig
  | AzureDatabaseConfig
  | AzureNetworkingConfig
  | AzureStorageConfig
  | AzureContainersConfig
  | AzureServerlessConfig
  | AzureQueuesConfig;

// ---------------------------------------------------------------------------
// Provider module interface — what each provider/category must export
// ---------------------------------------------------------------------------

export interface ProviderOutputs {
  providerResourceId: string;
  status: string;
  endpoints?: Record<string, string>;
  providerMetadata?: Record<string, unknown>;
}

export interface ProviderModule {
  buildProgram(config: ResourceConfig): pulumi.automation.PulumiFn;
  getOutputs(stackOutputs: Record<string, pulumi.automation.OutputValue>): ProviderOutputs;
}

// ---------------------------------------------------------------------------
// Action module — imperative operations (start/stop/restart/scale)
// ---------------------------------------------------------------------------

export interface ActionModule {
  start?(credentials: string, providerResourceId: string, metadata: Record<string, unknown>): Promise<void>;
  stop?(credentials: string, providerResourceId: string, metadata: Record<string, unknown>): Promise<void>;
  restart?(credentials: string, providerResourceId: string, metadata: Record<string, unknown>): Promise<void>;
  scale?(credentials: string, providerResourceId: string, scaleConfig: Record<string, unknown>): Promise<void>;
}

// ---------------------------------------------------------------------------
// Connection credential shapes per provider
// ---------------------------------------------------------------------------

export interface GcpCredentials {
  type: 'service_account';
  project_id: string;
  private_key: string;
  client_email: string;
  [key: string]: unknown;
}

export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  sessionToken?: string;
}

export interface AzureCredentials {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  subscriptionId: string;
}
