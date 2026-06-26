// ---------------------------------------------------------------------------
// Azure constants and defaults
// ---------------------------------------------------------------------------

export const AZURE_REGIONS = [
  'eastus',
  'eastus2',
  'westus',
  'westus2',
  'westus3',
  'centralus',
  'northcentralus',
  'southcentralus',
  'westeurope',
  'northeurope',
  'uksouth',
  'ukwest',
  'francecentral',
  'germanywestcentral',
  'swedencentral',
  'norwayeast',
  'southeastasia',
  'eastasia',
  'japaneast',
  'japanwest',
  'australiaeast',
  'australiasoutheast',
  'canadacentral',
  'canadaeast',
  'brazilsouth',
  'koreacentral',
  'southafricanorth',
  'uaenorth',
  'centralindia',
] as const;

export type AzureRegion = (typeof AZURE_REGIONS)[number];

// ---------------------------------------------------------------------------
// VM sizes
// ---------------------------------------------------------------------------

export const VM_SIZES = {
  // General purpose
  'Standard_B1s': { vcpus: 1, memoryGb: 1, description: 'Burstable 1 vCPU / 1 GiB' },
  'Standard_B2s': { vcpus: 2, memoryGb: 4, description: 'Burstable 2 vCPUs / 4 GiB' },
  'Standard_B2ms': { vcpus: 2, memoryGb: 8, description: 'Burstable 2 vCPUs / 8 GiB' },
  'Standard_D2s_v5': { vcpus: 2, memoryGb: 8, description: 'General purpose 2 vCPUs / 8 GiB' },
  'Standard_D4s_v5': { vcpus: 4, memoryGb: 16, description: 'General purpose 4 vCPUs / 16 GiB' },
  'Standard_D8s_v5': { vcpus: 8, memoryGb: 32, description: 'General purpose 8 vCPUs / 32 GiB' },
  // Compute optimized
  'Standard_F2s_v2': { vcpus: 2, memoryGb: 4, description: 'Compute optimized 2 vCPUs / 4 GiB' },
  'Standard_F4s_v2': { vcpus: 4, memoryGb: 8, description: 'Compute optimized 4 vCPUs / 8 GiB' },
  // Memory optimized
  'Standard_E2s_v5': { vcpus: 2, memoryGb: 16, description: 'Memory optimized 2 vCPUs / 16 GiB' },
  'Standard_E4s_v5': { vcpus: 4, memoryGb: 32, description: 'Memory optimized 4 vCPUs / 32 GiB' },
} as const;

// ---------------------------------------------------------------------------
// Database SKUs
// ---------------------------------------------------------------------------

export const POSTGRES_SKU_NAMES = [
  'Standard_B1ms',
  'Standard_B2s',
  'Standard_D2s_v3',
  'Standard_D4s_v3',
  'Standard_E2s_v3',
  'Standard_E4s_v3',
] as const;

export const MYSQL_SKU_NAMES = [
  'Standard_B1ms',
  'Standard_B2s',
  'Standard_D2ds_v4',
  'Standard_D4ds_v4',
] as const;

// ---------------------------------------------------------------------------
// Storage SKUs
// ---------------------------------------------------------------------------

export const STORAGE_SKU_NAMES = [
  'Standard_LRS',
  'Standard_GRS',
  'Standard_ZRS',
  'Standard_RAGRS',
  'Premium_LRS',
] as const;

// ---------------------------------------------------------------------------
// Service Bus SKUs
// ---------------------------------------------------------------------------

export const SERVICE_BUS_SKU_NAMES = ['Basic', 'Standard', 'Premium'] as const;

// ---------------------------------------------------------------------------
// Default configs
// ---------------------------------------------------------------------------

export const DEFAULTS = {
  vm: {
    vmSize: 'Standard_B2s',
    imagePublisher: 'Canonical',
    imageOffer: '0001-com-ubuntu-server-jammy',
    imageSku: '22_04-lts-gen2',
    osDiskSizeGb: 30,
    adminUsername: 'azureuser',
  },
  database: {
    engine: 'postgres' as const,
    skuName: 'Standard_B1ms',
    storageSizeGb: 32,
    version: '16',
  },
  networking: {
    addressSpace: '10.0.0.0/16',
    subnets: [
      { name: 'default', addressPrefix: '10.0.1.0/24' },
    ],
  },
  storage: {
    kind: 'StorageV2' as const,
    skuName: 'Standard_LRS' as const,
    publicAccess: false,
  },
  containers: {
    nodeCount: 3,
    vmSize: 'Standard_D2s_v5',
    kubernetesVersion: '1.29',
  },
  serverless: {
    runtime: 'node',
    runtimeVersion: '20',
  },
  queues: {
    skuName: 'Standard' as const,
    maxSizeInMegabytes: 1024,
  },
} as const;
