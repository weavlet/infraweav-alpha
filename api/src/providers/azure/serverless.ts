// ---------------------------------------------------------------------------
// Azure Serverless (Functions) — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureServerlessConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { DEFAULTS } from './constants.js';

const azureServerlessModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const fnConfig = config as AzureServerlessConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = fnConfig.name;
      const runtime = fnConfig.runtime || DEFAULTS.serverless.runtime;
      const runtimeVersion = fnConfig.runtimeVersion || DEFAULTS.serverless.runtimeVersion;

      // Storage account name for the function app (must be alphanumeric, <= 24 chars)
      const storageAccountName = fnConfig.storageAccountName
        || `${namePrefix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}fnsa`;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: fnConfig.region,
      });

      // Storage Account (required for Azure Functions)
      const storageAccount = new azure.storage.StorageAccount(`${namePrefix}-fnsa`, {
        accountName: storageAccountName,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        kind: 'StorageV2',
        sku: { name: 'Standard_LRS' },
        enableHttpsTrafficOnly: true,
        minimumTlsVersion: 'TLS1_2',
      });

      // Retrieve storage connection string
      const storageKeys = azure.storage.listStorageAccountKeysOutput({
        resourceGroupName: resourceGroup.name,
        accountName: storageAccount.name,
      });

      const primaryStorageKey = storageKeys.apply((keys) => keys.keys[0]?.value ?? '');
      const storageConnectionString = pulumi.all([storageAccount.name, primaryStorageKey]).apply(
        ([name, key]) => `DefaultEndpointsProtocol=https;AccountName=${name};AccountKey=${key};EndpointSuffix=core.windows.net`,
      );

      // App Service Plan (Consumption tier for serverless)
      const plan = new azure.web.AppServicePlan(`${namePrefix}-plan`, {
        name: `${namePrefix}-plan`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        kind: 'FunctionApp',
        reserved: runtime === 'python' || runtime === 'node', // Linux plan
        sku: {
          name: 'Y1',
          tier: 'Dynamic',
        },
      });

      // Determine runtime-specific settings
      const runtimeMap: Record<string, string> = {
        node: 'node',
        python: 'python',
        dotnet: 'dotnet',
        java: 'java',
        powershell: 'powershell',
      };

      const workerRuntime = runtimeMap[runtime] || runtime;

      // Function App
      const functionApp = new azure.web.WebApp(`${namePrefix}-fn`, {
        name: `${namePrefix}-fn`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        serverFarmId: plan.id,
        kind: 'FunctionApp',
        siteConfig: {
          appSettings: [
            { name: 'AzureWebJobsStorage', value: storageConnectionString },
            { name: 'FUNCTIONS_EXTENSION_VERSION', value: '~4' },
            { name: 'FUNCTIONS_WORKER_RUNTIME', value: workerRuntime },
            { name: 'WEBSITE_RUN_FROM_PACKAGE', value: '1' },
            ...(runtime === 'node'
              ? [{ name: 'WEBSITE_NODE_DEFAULT_VERSION', value: `~${runtimeVersion}` }]
              : []),
          ],
        },
        httpsOnly: true,
      });

      // Exports
      return {
        functionAppId: functionApp.id,
        functionAppName: functionApp.name,
        functionAppUrl: functionApp.defaultHostName.apply(
          (host) => host ? `https://${host}` : '',
        ),
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['functionAppId']?.value as string) ?? '',
      status: 'running',
      endpoints: {
        url: (outputs['functionAppUrl']?.value as string) ?? '',
      },
      providerMetadata: {
        functionAppName: outputs['functionAppName']?.value ?? '',
        functionAppUrl: outputs['functionAppUrl']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureServerlessModule;
