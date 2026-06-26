// ---------------------------------------------------------------------------
// Azure Networking — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureNetworkingConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { DEFAULTS } from './constants.js';

const azureNetworkingModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const netConfig = config as AzureNetworkingConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = netConfig.name;
      const addressSpace = netConfig.addressSpace || DEFAULTS.networking.addressSpace;
      const subnetDefs = netConfig.subnets?.length
        ? netConfig.subnets
        : DEFAULTS.networking.subnets;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: netConfig.region,
      });

      // Virtual Network
      const vnet = new azure.network.VirtualNetwork(`${namePrefix}-vnet`, {
        virtualNetworkName: `${namePrefix}-vnet`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        addressSpace: {
          addressPrefixes: [addressSpace],
        },
      });

      // Subnets
      const subnets = subnetDefs.map(
        (def, i) =>
          new azure.network.Subnet(`${namePrefix}-subnet-${def.name}`, {
            subnetName: def.name,
            resourceGroupName: resourceGroup.name,
            virtualNetworkName: vnet.name,
            addressPrefix: def.addressPrefix,
          }),
      );

      // Network Security Group
      const nsg = new azure.network.NetworkSecurityGroup(`${namePrefix}-nsg`, {
        networkSecurityGroupName: `${namePrefix}-nsg`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        securityRules: [
          {
            name: 'DenyAllInbound',
            priority: 4096,
            direction: 'Inbound',
            access: 'Deny',
            protocol: '*',
            sourcePortRange: '*',
            destinationPortRange: '*',
            sourceAddressPrefix: '*',
            destinationAddressPrefix: '*',
          },
        ],
      });

      // Exports
      return {
        vnetId: vnet.id,
        subnetIds: pulumi.all(subnets.map((s) => s.id)),
        nsgId: nsg.id,
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['vnetId']?.value as string) ?? '',
      status: 'active',
      providerMetadata: {
        vnetId: outputs['vnetId']?.value ?? '',
        subnetIds: outputs['subnetIds']?.value ?? [],
        nsgId: outputs['nsgId']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureNetworkingModule;
