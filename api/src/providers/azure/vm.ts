// ---------------------------------------------------------------------------
// Azure VM — Pulumi provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AzureVmConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import { DEFAULTS } from './constants.js';

const azureVmModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const vmConfig = config as AzureVmConfig;

    return async () => {
      const azure = await import('@pulumi/azure-native');

      const namePrefix = vmConfig.name;
      const vmSize = vmConfig.vmSize || DEFAULTS.vm.vmSize;
      const publisher = vmConfig.imagePublisher || DEFAULTS.vm.imagePublisher;
      const offer = vmConfig.imageOffer || DEFAULTS.vm.imageOffer;
      const sku = vmConfig.imageSku || DEFAULTS.vm.imageSku;
      const osDiskSizeGb = vmConfig.osDiskSizeGb || DEFAULTS.vm.osDiskSizeGb;
      const adminUsername = vmConfig.adminUsername || DEFAULTS.vm.adminUsername;

      // Resource Group
      const resourceGroup = new azure.resources.ResourceGroup(`${namePrefix}-rg`, {
        resourceGroupName: `${namePrefix}-rg`,
        location: vmConfig.region,
      });

      // Virtual Network
      const vnet = new azure.network.VirtualNetwork(`${namePrefix}-vnet`, {
        virtualNetworkName: `${namePrefix}-vnet`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        addressSpace: {
          addressPrefixes: ['10.0.0.0/16'],
        },
      });

      // Subnet
      const subnet = new azure.network.Subnet(`${namePrefix}-subnet`, {
        subnetName: `${namePrefix}-subnet`,
        resourceGroupName: resourceGroup.name,
        virtualNetworkName: vnet.name,
        addressPrefix: '10.0.1.0/24',
      });

      // Public IP
      const publicIp = new azure.network.PublicIPAddress(`${namePrefix}-pip`, {
        publicIpAddressName: `${namePrefix}-pip`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        publicIPAllocationMethod: 'Static',
        sku: { name: 'Standard' },
      });

      // Network Security Group
      const nsg = new azure.network.NetworkSecurityGroup(`${namePrefix}-nsg`, {
        networkSecurityGroupName: `${namePrefix}-nsg`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        securityRules: [
          {
            name: 'AllowSSH',
            priority: 1000,
            direction: 'Inbound',
            access: 'Allow',
            protocol: 'Tcp',
            sourcePortRange: '*',
            destinationPortRange: '22',
            sourceAddressPrefix: '*',
            destinationAddressPrefix: '*',
          },
        ],
      });

      // Network Interface
      const nic = new azure.network.NetworkInterface(`${namePrefix}-nic`, {
        networkInterfaceName: `${namePrefix}-nic`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        ipConfigurations: [
          {
            name: 'ipconfig1',
            subnet: { id: subnet.id },
            privateIPAllocationMethod: 'Dynamic',
            publicIPAddress: { id: publicIp.id },
          },
        ],
        networkSecurityGroup: { id: nsg.id },
      });

      // OS Profile — choose SSH key or password
      const osProfile: Record<string, unknown> = {
        computerName: namePrefix,
        adminUsername,
      };

      const linuxConfiguration: Record<string, unknown> = {};

      if (vmConfig.sshPublicKey) {
        linuxConfiguration.disablePasswordAuthentication = true;
        linuxConfiguration.ssh = {
          publicKeys: [
            {
              path: `/home/${adminUsername}/.ssh/authorized_keys`,
              keyData: vmConfig.sshPublicKey,
            },
          ],
        };
      } else if (vmConfig.adminPassword) {
        osProfile.adminPassword = vmConfig.adminPassword;
        linuxConfiguration.disablePasswordAuthentication = false;
      }

      // Virtual Machine
      const vm = new azure.compute.VirtualMachine(`${namePrefix}-vm`, {
        vmName: `${namePrefix}-vm`,
        resourceGroupName: resourceGroup.name,
        location: resourceGroup.location,
        hardwareProfile: {
          vmSize,
        },
        storageProfile: {
          imageReference: {
            publisher,
            offer,
            sku,
            version: 'latest',
          },
          osDisk: {
            name: `${namePrefix}-osdisk`,
            createOption: 'FromImage',
            diskSizeGB: osDiskSizeGb,
            managedDisk: {
              storageAccountType: 'Premium_LRS',
            },
          },
        },
        osProfile: {
          ...osProfile,
          linuxConfiguration,
        },
        networkProfile: {
          networkInterfaces: [{ id: nic.id, primary: true }],
        },
      });

      // Exports
      return {
        vmId: vm.id,
        publicIp: publicIp.ipAddress,
        privateIp: nic.ipConfigurations.apply(
          (configs) => configs?.[0]?.privateIPAddress ?? '',
        ),
        resourceGroupName: resourceGroup.name,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: (outputs['vmId']?.value as string) ?? '',
      status: 'running',
      endpoints: {
        ssh: outputs['publicIp']?.value ? `ssh://${outputs['publicIp'].value}:22` : '',
      },
      providerMetadata: {
        publicIp: outputs['publicIp']?.value ?? '',
        privateIp: outputs['privateIp']?.value ?? '',
        resourceGroupName: outputs['resourceGroupName']?.value ?? '',
      },
    };
  },
};

export default azureVmModule;
