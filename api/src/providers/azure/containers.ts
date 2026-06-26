// ---------------------------------------------------------------------------
// Azure Containers (AKS) — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureContainersConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { DEFAULTS } from './constants.js';

const azureContainersModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const aksConfig = config as AzureContainersConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = aksConfig.name;
      const nodeCount = aksConfig.nodeCount ?? DEFAULTS.containers.nodeCount;
      const vmSize = aksConfig.vmSize || DEFAULTS.containers.vmSize;
      const k8sVersion = aksConfig.kubernetesVersion || DEFAULTS.containers.kubernetesVersion;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: aksConfig.region,
      });

      // AKS Managed Cluster
      const cluster = new azure.containerservice.ManagedCluster(`${namePrefix}-aks`, {
        resourceName: `${namePrefix}-aks`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        kubernetesVersion: k8sVersion,
        dnsPrefix: namePrefix,
        agentPoolProfiles: [
          {
            name: 'default',
            count: nodeCount,
            vmSize,
            mode: 'System',
            osType: 'Linux',
            type: 'VirtualMachineScaleSets',
          },
        ],
        identity: {
          type: 'SystemAssigned',
        },
        networkProfile: {
          networkPlugin: 'azure',
          loadBalancerSku: 'standard',
        },
      });

      // Retrieve kubeconfig
      const creds = azure.containerservice.listManagedClusterUserCredentialsOutput({
        resourceGroupName: resourceGroup.name,
        resourceName: cluster.name,
      });

      const kubeConfigEncoded = creds.apply(
        (c) => c.kubeconfigs?.[0]?.value ?? '',
      );

      const kubeConfigRaw = kubeConfigEncoded.apply((encoded) =>
        encoded ? Buffer.from(encoded, 'base64').toString('utf-8') : '',
      );

      // Exports
      return {
        clusterId: cluster.id,
        clusterName: cluster.name,
        kubeConfigRaw: pulumi.secret(kubeConfigRaw),
        fqdn: cluster.fqdn,
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['clusterId']?.value as string) ?? '',
      status: 'running',
      endpoints: {
        kubernetes: outputs['fqdn']?.value ? `https://${outputs['fqdn'].value}` : '',
      },
      providerMetadata: {
        clusterName: outputs['clusterName']?.value ?? '',
        fqdn: outputs['fqdn']?.value ?? '',
        kubeConfigRaw: outputs['kubeConfigRaw']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureContainersModule;
