// ---------------------------------------------------------------------------
// Azure Queues (Service Bus) — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureQueuesConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { DEFAULTS } from './constants.js';

const azureQueuesModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const qConfig = config as AzureQueuesConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = qConfig.name;
      const skuName = qConfig.skuName || DEFAULTS.queues.skuName;
      const maxSizeInMegabytes = qConfig.maxSizeInMegabytes ?? DEFAULTS.queues.maxSizeInMegabytes;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: qConfig.region,
      });

      // Service Bus Namespace
      const namespace = new azure.servicebus.Namespace(`${namePrefix}-sbns`, {
        namespaceName: `${namePrefix}-sbns`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        sku: {
          name: skuName,
          tier: skuName,
        },
      });

      // Service Bus Queue
      const queue = new azure.servicebus.Queue(`${namePrefix}-queue`, {
        queueName: `${namePrefix}-queue`,
        resourceGroupName: resourceGroup.name,
        namespaceName: namespace.name,
        maxSizeInMegabytes,
        enablePartitioning: skuName !== 'Premium',
      });

      // Retrieve the primary connection string via an authorization rule
      const namespaceKeys = azure.servicebus.listNamespaceKeysOutput({
        resourceGroupName: resourceGroup.name,
        namespaceName: namespace.name,
        authorizationRuleName: 'RootManageSharedAccessKey',
      });

      const connectionString = namespaceKeys.apply(
        (keys) => keys.primaryConnectionString ?? '',
      );

      // Exports
      return {
        namespaceId: namespace.id,
        namespaceName: namespace.name,
        queueName: queue.name,
        connectionString: pulumi.secret(connectionString),
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['namespaceId']?.value as string) ?? '',
      status: 'active',
      endpoints: {
        connectionString: (outputs['connectionString']?.value as string) ?? '',
      },
      providerMetadata: {
        namespaceName: outputs['namespaceName']?.value ?? '',
        queueName: outputs['queueName']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureQueuesModule;
