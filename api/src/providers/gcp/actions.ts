import type { ActionModule } from '../types.js';
import {
  startInstance,
  stopInstance,
} from '../../services/gcp/compute.js';

/**
 * Imperative VM actions using the @google-cloud/compute SDK.
 * These operate directly on GCP resources without going through Pulumi.
 */
const gcpVmActions: ActionModule = {
  async start(credentials: string, providerResourceId: string, metadata: Record<string, unknown>) {
    const creds = JSON.parse(credentials);
    const projectId = creds.project_id;
    const zone = metadata.zone as string;

    if (!zone) {
      throw new Error('VM metadata must include "zone" to perform start action');
    }

    await startInstance(credentials, projectId, zone, providerResourceId);
  },

  async stop(credentials: string, providerResourceId: string, metadata: Record<string, unknown>) {
    const creds = JSON.parse(credentials);
    const projectId = creds.project_id;
    const zone = metadata.zone as string;

    if (!zone) {
      throw new Error('VM metadata must include "zone" to perform stop action');
    }

    await stopInstance(credentials, projectId, zone, providerResourceId);
  },

  async restart(credentials: string, providerResourceId: string, metadata: Record<string, unknown>) {
    const creds = JSON.parse(credentials);
    const projectId = creds.project_id;
    const zone = metadata.zone as string;

    if (!zone) {
      throw new Error('VM metadata must include "zone" to perform restart action');
    }

    // GCP does not have a native restart — stop then start
    await stopInstance(credentials, projectId, zone, providerResourceId);
    await startInstance(credentials, projectId, zone, providerResourceId);
  },
};

export default gcpVmActions;
