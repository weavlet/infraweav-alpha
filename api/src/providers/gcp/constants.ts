// ---------------------------------------------------------------------------
// GCP regions and zones
// ---------------------------------------------------------------------------

export const GCP_REGIONS = [
  'us-central1',
  'us-east1',
  'us-east4',
  'us-west1',
  'us-west2',
  'us-west4',
  'europe-west1',
  'europe-west2',
  'europe-west3',
  'europe-west4',
  'europe-west6',
  'asia-east1',
  'asia-east2',
  'asia-northeast1',
  'asia-northeast2',
  'asia-northeast3',
  'asia-south1',
  'asia-southeast1',
  'asia-southeast2',
  'australia-southeast1',
  'southamerica-east1',
] as const;

export const GCP_ZONES = [
  'us-central1-a',
  'us-central1-b',
  'us-central1-c',
  'us-east1-b',
  'us-east1-c',
  'us-east1-d',
  'us-west1-a',
  'us-west1-b',
  'europe-west1-b',
  'europe-west1-c',
  'europe-west1-d',
  'asia-east1-a',
  'asia-east1-b',
  'asia-east1-c',
] as const;

// ---------------------------------------------------------------------------
// Compute machine types
// ---------------------------------------------------------------------------

export const MACHINE_TYPES = [
  'e2-micro',
  'e2-small',
  'e2-medium',
  'e2-standard-2',
  'e2-standard-4',
  'e2-standard-8',
  'e2-standard-16',
  'n2-standard-2',
  'n2-standard-4',
  'n2-standard-8',
  'n2-standard-16',
  'n2-standard-32',
  'n2-highmem-2',
  'n2-highmem-4',
  'n2-highcpu-2',
  'n2-highcpu-4',
  'c2-standard-4',
  'c2-standard-8',
] as const;

// ---------------------------------------------------------------------------
// Cloud SQL database tiers
// ---------------------------------------------------------------------------

export const DB_TIERS = [
  'db-f1-micro',
  'db-g1-small',
  'db-custom-1-3840',
  'db-custom-2-7680',
  'db-custom-4-15360',
  'db-custom-8-30720',
  'db-custom-16-61440',
] as const;

// ---------------------------------------------------------------------------
// Cloud Run defaults
// ---------------------------------------------------------------------------

export const CLOUD_RUN_DEFAULTS = {
  port: 8080,
  minInstances: 0,
  maxInstances: 10,
  memory: '512Mi',
  cpu: '1',
} as const;

// ---------------------------------------------------------------------------
// Default configs for each resource type
// ---------------------------------------------------------------------------

export const DEFAULTS = {
  vm: {
    machineType: 'e2-medium',
    imageFamily: 'debian-12',
    imageProject: 'debian-cloud',
    diskSizeGb: 20,
    zone: 'us-central1-a',
    region: 'us-central1',
  },
  database: {
    tier: 'db-custom-1-3840',
    storageSizeGb: 10,
    version: { postgres: 'POSTGRES_15', mysql: 'MYSQL_8_0' },
    region: 'us-central1',
  },
  networking: {
    cidrBlock: '10.0.0.0/16',
    region: 'us-central1',
  },
  storage: {
    location: 'US',
    storageClass: 'STANDARD' as const,
  },
  containers: {
    gke: {
      nodeCount: 3,
      machineType: 'e2-standard-4',
    },
    cloudRun: CLOUD_RUN_DEFAULTS,
  },
  serverless: {
    runtime: 'nodejs20',
    entryPoint: 'handler',
    memory: '256Mi',
    timeout: 60,
  },
  queues: {
    messageRetentionDuration: '604800s', // 7 days
    ackDeadlineSeconds: 10,
  },
} as const;
