import compute from '@google-cloud/compute';
import { createGCPAuth } from './auth.js';

export interface VMInstance {
  name: string;
  zone: string;
  machineType: string;
  status: string;
  externalIp?: string;
  internalIp?: string;
  creationTimestamp: string;
}

export interface CreateVMConfig {
  name: string;
  machineType: string;
  zone: string;
  imageFamily: string;
  imageProject: string;
  diskSizeGb: number;
  tags?: string[];
  sshPublicKey?: string;
  startupScript?: string;
}

function getClients(serviceAccountJson: string) {
  const credentials = JSON.parse(serviceAccountJson);
  const auth = createGCPAuth(serviceAccountJson);
  const projectId = credentials.project_id;
  const instancesClient = new compute.InstancesClient({ auth, projectId });
  const zoneOpsClient = new compute.ZoneOperationsClient({ auth, projectId });
  return { instancesClient, zoneOpsClient, projectId };
}

async function waitForZoneOperation(
  zoneOpsClient: InstanceType<typeof compute.ZoneOperationsClient>,
  project: string,
  zone: string,
  operationName: string,
  timeoutMs: number = 180000
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const [op] = await zoneOpsClient.get({ project, zone, operation: operationName });
    if (op.status === 'DONE') {
      if (op.error && op.error.errors && op.error.errors.length > 0) {
        throw new Error(`Operation failed: ${op.error.errors.map((e: any) => e.message).join(', ')}`);
      }
      return;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error('Operation timed out');
}

export async function listInstances(
  serviceAccountJson: string,
  projectId: string,
  zone?: string
): Promise<VMInstance[]> {
  const { instancesClient } = getClients(serviceAccountJson);
  const instances: VMInstance[] = [];

  if (zone) {
    const [instanceList] = await instancesClient.list({ project: projectId, zone });
    for (const inst of instanceList || []) {
      instances.push(mapInstance(inst, zone));
    }
  } else {
    const aggListResponse = instancesClient.aggregatedListAsync({ project: projectId });
    for await (const [zonePath, scopedList] of aggListResponse) {
      const z = zonePath.replace('zones/', '');
      for (const inst of scopedList.instances || []) {
        instances.push(mapInstance(inst, z));
      }
    }
  }

  return instances;
}

export async function getInstance(
  serviceAccountJson: string,
  projectId: string,
  zone: string,
  name: string
): Promise<VMInstance> {
  const { instancesClient } = getClients(serviceAccountJson);
  const [instance] = await instancesClient.get({ project: projectId, zone, instance: name });
  return mapInstance(instance, zone);
}

export async function createInstance(
  serviceAccountJson: string,
  projectId: string,
  config: CreateVMConfig
): Promise<VMInstance> {
  const { instancesClient, zoneOpsClient } = getClients(serviceAccountJson);

  const metadata: { key: string; value: string }[] = [];
  if (config.sshPublicKey) {
    metadata.push({
      key: 'ssh-keys',
      value: `infraweav:${config.sshPublicKey}`,
    });
  }
  if (config.startupScript) {
    metadata.push({
      key: 'startup-script',
      value: config.startupScript,
    });
  }

  const [response] = await instancesClient.insert({
    project: projectId,
    zone: config.zone,
    instanceResource: {
      name: config.name,
      machineType: `zones/${config.zone}/machineTypes/${config.machineType}`,
      disks: [
        {
          boot: true,
          autoDelete: true,
          initializeParams: {
            sourceImage: `projects/${config.imageProject}/global/images/family/${config.imageFamily}`,
            diskSizeGb: String(config.diskSizeGb),
            diskType: `zones/${config.zone}/diskTypes/pd-standard`,
          },
        },
      ],
      networkInterfaces: [
        {
          network: 'global/networks/default',
          accessConfigs: [
            {
              name: 'External NAT',
              type: 'ONE_TO_ONE_NAT',
            },
          ],
        },
      ],
      tags: config.tags ? { items: config.tags } : undefined,
      metadata: metadata.length > 0 ? { items: metadata } : undefined,
    },
  });

  // Wait for operation to complete by polling
  const operationName = response.latestResponse?.name || response.name;
  if (operationName) {
    await waitForZoneOperation(zoneOpsClient, projectId, config.zone, String(operationName));
  } else {
    // Fallback: just wait a bit
    await new Promise((r) => setTimeout(r, 10000));
  }

  // Fetch the created instance
  return getInstance(serviceAccountJson, projectId, config.zone, config.name);
}

export async function deleteInstance(
  serviceAccountJson: string,
  projectId: string,
  zone: string,
  name: string
): Promise<void> {
  const { instancesClient, zoneOpsClient } = getClients(serviceAccountJson);
  const [response] = await instancesClient.delete({
    project: projectId,
    zone,
    instance: name,
  });
  const operationName = response.latestResponse?.name || response.name;
  if (operationName) {
    await waitForZoneOperation(zoneOpsClient, projectId, zone, String(operationName));
  }
}

export async function startInstance(
  serviceAccountJson: string,
  projectId: string,
  zone: string,
  name: string
): Promise<void> {
  const { instancesClient, zoneOpsClient } = getClients(serviceAccountJson);
  const [response] = await instancesClient.start({
    project: projectId,
    zone,
    instance: name,
  });
  const operationName = response.latestResponse?.name || response.name;
  if (operationName) {
    await waitForZoneOperation(zoneOpsClient, projectId, zone, String(operationName));
  }
}

export async function stopInstance(
  serviceAccountJson: string,
  projectId: string,
  zone: string,
  name: string
): Promise<void> {
  const { instancesClient, zoneOpsClient } = getClients(serviceAccountJson);
  const [response] = await instancesClient.stop({
    project: projectId,
    zone,
    instance: name,
  });
  const operationName = response.latestResponse?.name || response.name;
  if (operationName) {
    await waitForZoneOperation(zoneOpsClient, projectId, zone, String(operationName));
  }
}

function mapInstance(inst: Record<string, any>, zone: string): VMInstance {
  const networkInterfaces = inst.networkInterfaces || [];
  const accessConfigs = networkInterfaces[0]?.accessConfigs || [];

  return {
    name: inst.name || '',
    zone,
    machineType: (inst.machineType || '').split('/').pop() || '',
    status: (inst.status || '').toLowerCase(),
    externalIp: accessConfigs[0]?.natIP || undefined,
    internalIp: networkInterfaces[0]?.networkIP || undefined,
    creationTimestamp: inst.creationTimestamp || '',
  };
}
