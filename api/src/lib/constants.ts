export const GCP_ZONES = [
  'us-central1-a',
  'us-central1-b',
  'us-central1-c',
  'us-east1-b',
  'us-east1-c',
  'us-west1-a',
  'us-west1-b',
  'europe-west1-b',
  'europe-west1-c',
  'asia-east1-a',
  'asia-east1-b',
] as const;

export const MACHINE_TYPES = [
  'e2-micro',
  'e2-small',
  'e2-medium',
  'e2-standard-2',
  'e2-standard-4',
  'n1-standard-1',
  'n1-standard-2',
  'n1-standard-4',
] as const;

export const IMAGE_FAMILIES = [
  { family: 'ubuntu-2204-lts', project: 'ubuntu-os-cloud', label: 'Ubuntu 22.04 LTS' },
  { family: 'ubuntu-2404-lts-amd64', project: 'ubuntu-os-cloud', label: 'Ubuntu 24.04 LTS' },
  { family: 'debian-12', project: 'debian-cloud', label: 'Debian 12' },
  { family: 'cos-stable', project: 'cos-cloud', label: 'Container-Optimized OS' },
] as const;

export const DEFAULT_VM_CONFIG = {
  zone: 'us-central1-a',
  machineType: 'e2-micro',
  imageFamily: 'ubuntu-2204-lts',
  imageProject: 'ubuntu-os-cloud',
  diskSizeGb: 20,
} as const;
