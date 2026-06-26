// ---------------------------------------------------------------------------
// Azure imperative actions (VM start/stop/deallocate)
// ---------------------------------------------------------------------------
//
// NOTE: These actions require the @azure/arm-compute SDK which is not yet
// installed. The structure is in place; implementations are marked with TODOs.
// Once @azure/arm-compute and @azure/identity are added as dependencies,
// uncomment the SDK calls below.
// ---------------------------------------------------------------------------

import type { ActionModule } from '../types.js';

/**
 * Parse the resource group name and VM name from an Azure resource ID.
 * Format: /subscriptions/{sub}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/{vm}
 */
function parseVmResourceId(resourceId: string): { resourceGroup: string; vmName: string } {
  const rgMatch = resourceId.match(/resourceGroups\/([^/]+)/i);
  const vmMatch = resourceId.match(/virtualMachines\/([^/]+)/i);

  if (!rgMatch || !vmMatch) {
    throw new Error(`Cannot parse Azure VM resource ID: ${resourceId}`);
  }

  return {
    resourceGroup: rgMatch[1],
    vmName: vmMatch[1],
  };
}

/**
 * Create an authenticated ComputeManagementClient.
 * TODO: Uncomment once @azure/arm-compute and @azure/identity are installed.
 */
// async function getComputeClient(credentials: string) {
//   const { ClientSecretCredential } = await import('@azure/identity');
//   const { ComputeManagementClient } = await import('@azure/arm-compute');
//   const creds = JSON.parse(credentials);
//   const credential = new ClientSecretCredential(
//     creds.tenantId,
//     creds.clientId,
//     creds.clientSecret,
//   );
//   return new ComputeManagementClient(credential, creds.subscriptionId);
// }

const azureActions: ActionModule = {
  async start(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const { resourceGroup, vmName } = parseVmResourceId(providerResourceId);

    // TODO: Implement once @azure/arm-compute is installed
    // const client = await getComputeClient(credentials);
    // await client.virtualMachines.beginStartAndWait(resourceGroup, vmName);

    console.log(`[azure:actions] start VM ${vmName} in ${resourceGroup} — not yet implemented`);
    throw new Error(
      `Azure VM start not yet implemented. Install @azure/arm-compute to enable. ` +
      `Target: resourceGroup=${resourceGroup}, vm=${vmName}`,
    );
  },

  async stop(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const { resourceGroup, vmName } = parseVmResourceId(providerResourceId);

    // TODO: Implement once @azure/arm-compute is installed
    // const client = await getComputeClient(credentials);
    // await client.virtualMachines.beginDeallocateAndWait(resourceGroup, vmName);

    console.log(`[azure:actions] stop (deallocate) VM ${vmName} in ${resourceGroup} — not yet implemented`);
    throw new Error(
      `Azure VM stop not yet implemented. Install @azure/arm-compute to enable. ` +
      `Target: resourceGroup=${resourceGroup}, vm=${vmName}`,
    );
  },

  async restart(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const { resourceGroup, vmName } = parseVmResourceId(providerResourceId);

    // TODO: Implement once @azure/arm-compute is installed
    // const client = await getComputeClient(credentials);
    // await client.virtualMachines.beginRestartAndWait(resourceGroup, vmName);

    console.log(`[azure:actions] restart VM ${vmName} in ${resourceGroup} — not yet implemented`);
    throw new Error(
      `Azure VM restart not yet implemented. Install @azure/arm-compute to enable. ` +
      `Target: resourceGroup=${resourceGroup}, vm=${vmName}`,
    );
  },

  async scale(credentials: string, providerResourceId: string, scaleConfig: Record<string, unknown>) {
    const { resourceGroup, vmName } = parseVmResourceId(providerResourceId);
    const newVmSize = scaleConfig['vmSize'] as string | undefined;

    if (!newVmSize) {
      throw new Error('scale() requires scaleConfig.vmSize');
    }

    // TODO: Implement once @azure/arm-compute is installed
    // const client = await getComputeClient(credentials);
    // await client.virtualMachines.beginUpdateAndWait(resourceGroup, vmName, {
    //   hardwareProfile: { vmSize: newVmSize },
    // });

    console.log(`[azure:actions] scale VM ${vmName} to ${newVmSize} in ${resourceGroup} — not yet implemented`);
    throw new Error(
      `Azure VM scale not yet implemented. Install @azure/arm-compute to enable. ` +
      `Target: resourceGroup=${resourceGroup}, vm=${vmName}, newSize=${newVmSize}`,
    );
  },
};

export default azureActions;
