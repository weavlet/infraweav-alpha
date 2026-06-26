// ---------------------------------------------------------------------------
// AWS constants and default configurations
// ---------------------------------------------------------------------------

export const AWS_REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'eu-central-1',
  'eu-north-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
  'ap-northeast-2',
  'ap-south-1',
  'sa-east-1',
  'ca-central-1',
] as const;

export type AwsRegion = (typeof AWS_REGIONS)[number];

export const INSTANCE_TYPES = [
  't3.micro',
  't3.small',
  't3.medium',
  't3.large',
  't3.xlarge',
  'm5.large',
  'm5.xlarge',
  'm5.2xlarge',
  'c5.large',
  'c5.xlarge',
  'c5.2xlarge',
  'r5.large',
  'r5.xlarge',
] as const;

export const RDS_INSTANCE_CLASSES = [
  'db.t3.micro',
  'db.t3.small',
  'db.t3.medium',
  'db.t3.large',
  'db.m5.large',
  'db.m5.xlarge',
  'db.m5.2xlarge',
  'db.r5.large',
  'db.r5.xlarge',
] as const;

export const RDS_ENGINE_MAP: Record<string, { family: string; defaultVersion: string }> = {
  postgres: { family: 'postgres', defaultVersion: '15.4' },
  mysql: { family: 'mysql', defaultVersion: '8.0' },
  mariadb: { family: 'mariadb', defaultVersion: '10.11' },
};

// ---------------------------------------------------------------------------
// Default configurations per resource type
// ---------------------------------------------------------------------------

export const VM_DEFAULTS = {
  instanceType: 't3.micro',
  volumeSizeGb: 20,
  region: 'us-east-1',
} as const;

export const DATABASE_DEFAULTS = {
  instanceClass: 'db.t3.micro',
  allocatedStorageGb: 20,
  engineVersion: '15.4',
  multiAz: false,
} as const;

export const NETWORKING_DEFAULTS = {
  cidrBlock: '10.0.0.0/16',
  enableNatGateway: false,
} as const;

export const STORAGE_DEFAULTS = {
  acl: 'private' as const,
  versioning: false,
  encryption: true,
} as const;

export const CONTAINERS_DEFAULTS = {
  cpu: 256,
  memory: 512,
  desiredCount: 1,
  nodeInstanceType: 't3.medium',
  nodeCount: 2,
} as const;

export const SERVERLESS_DEFAULTS = {
  runtime: 'nodejs18.x',
  handler: 'index.handler',
  memorySize: 128,
  timeout: 30,
} as const;

export const QUEUES_DEFAULTS = {
  fifo: false,
  visibilityTimeoutSeconds: 30,
  messageRetentionSeconds: 345600, // 4 days
} as const;
