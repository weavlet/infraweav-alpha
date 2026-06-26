// ---------------------------------------------------------------------------
// Azure Storage — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureStorageConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import { DEFAULTS } from './constants.js';

const azureStorageModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const storConfig = config as AzureStorageConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = storConfig.name;
      // Storage account names must be 3-24 chars, lowercase alphanumeric only
      const accountName = namePrefix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
      const kind = storConfig.kind || DEFAULTS.storage.kind;
      const skuName = storConfig.skuName || DEFAULTS.storage.skuName;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: storConfig.region,
      });

      // Storage Account
      const storageAccount = new azure.storage.StorageAccount(`${namePrefix}-sa`, {
        accountName,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        kind,
        sku: { name: skuName },
        allowBlobPublicAccess: storConfig.publicAccess ?? DEFAULTS.storage.publicAccess,
        minimumTlsVersion: 'TLS1_2',
        enableHttpsTrafficOnly: true,
      });

      // Optional blob container
      if (storConfig.containerName) {
        new azure.storage.BlobContainer(`${namePrefix}-container`, {
          containerName: storConfig.containerName,
          resourceGroupName: resourceGroup.name,
          accountName: storageAccount.name,
          publicAccess: storConfig.publicAccess ? 'Blob' : 'None',
        });
      }

      // Exports
      return {
        storageAccountId: storageAccount.id,
        storageAccountName: storageAccount.name,
        primaryBlobEndpoint: storageAccount.primaryEndpoints.apply(
          (ep) => ep?.blob ?? '',
        ),
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['storageAccountId']?.value as string) ?? '',
      status: 'active',
      endpoints: {
        blob: (outputs['primaryBlobEndpoint']?.value as string) ?? '',
      },
      providerMetadata: {
        storageAccountName: outputs['storageAccountName']?.value ?? '',
        primaryBlobEndpoint: outputs['primaryBlobEndpoint']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureStorageModule;
