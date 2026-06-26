import type { ProviderModule, ProviderOutputs, GcpNetworkingConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpNetworkingModule: ProviderModule = {
  buildProgram(config) {
    const netConfig = config as GcpNetworkingConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: netConfig.region,
      });

      // Create the VPC network
      const network = new gcp.compute.Network(
        netConfig.name,
        {
          name: netConfig.name,
          autoCreateSubnetworks: false,
        },
        { provider },
      );

      // Create subnets
      const subnetOutputs: Record<string, pulumi.Output<string>> = {};
      const subnets = netConfig.subnets.map((subnetDef, i) => {
        const subnet = new gcp.compute.Subnetwork(
          subnetDef.name,
          {
            name: subnetDef.name,
            network: network.id,
            ipCidrRange: subnetDef.cidr,
            region: subnetDef.region,
          },
          { provider, dependsOn: [network] },
        );
        subnetOutputs[subnetDef.name] = subnet.ipCidrRange;
        return subnet;
      });

      // Create firewall rules for allowed ports
      if (netConfig.allowedPorts && netConfig.allowedPorts.length > 0) {
        new gcp.compute.Firewall(
          `${netConfig.name}-allow-ports`,
          {
            name: `${netConfig.name}-allow-ports`,
            network: network.selfLink,
            allows: netConfig.allowedPorts.map((port) => ({
              protocol: 'tcp',
              ports: [String(port)],
            })),
            sourceRanges: ['0.0.0.0/0'],
          },
          { provider, dependsOn: [network] },
        );
      }

      // Always allow internal traffic
      new gcp.compute.Firewall(
        `${netConfig.name}-allow-internal`,
        {
          name: `${netConfig.name}-allow-internal`,
          network: network.selfLink,
          allows: [
            { protocol: 'tcp', ports: ['0-65535'] },
            { protocol: 'udp', ports: ['0-65535'] },
            { protocol: 'icmp' },
          ],
          sourceRanges: [netConfig.cidrBlock],
        },
        { provider, dependsOn: [network] },
      );

      return {
        networkName: network.name,
        networkSelfLink: network.selfLink,
        networkId: network.id,
        subnetCidrs: pulumi.output(subnetOutputs),
        subnetCount: subnets.length,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['networkName']?.value as string,
      status: 'active',
      endpoints: {
        selfLink: (outputs['networkSelfLink']?.value as string) || '',
      },
      providerMetadata: {
        networkId: outputs['networkId']?.value as string,
        subnetCidrs: outputs['subnetCidrs']?.value as Record<string, string>,
        subnetCount: outputs['subnetCount']?.value as number,
      },
    };
  },
};

export default gcpNetworkingModule;
