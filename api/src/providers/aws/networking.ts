// ---------------------------------------------------------------------------
// AWS Networking (VPC + Subnets + IGW + Route Tables + SG) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsNetworkingConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { NETWORKING_DEFAULTS } from './constants.js';

const awsNetworkingModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const netConfig = config as AwsNetworkingConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = netConfig.name;
      const cidr = netConfig.cidrBlock || NETWORKING_DEFAULTS.cidrBlock;

      // --- VPC ---
      const vpc = new aws.ec2.Vpc(`${namePrefix}-vpc`, {
        cidrBlock: cidr,
        enableDnsSupport: true,
        enableDnsHostnames: true,
        tags: { Name: `${namePrefix}-vpc`, ManagedBy: 'infraweav' },
      });

      // --- Internet Gateway ---
      const igw = new aws.ec2.InternetGateway(`${namePrefix}-igw`, {
        vpcId: vpc.id,
        tags: { Name: `${namePrefix}-igw`, ManagedBy: 'infraweav' },
      });

      // --- Public Route Table ---
      const publicRouteTable = new aws.ec2.RouteTable(`${namePrefix}-public-rt`, {
        vpcId: vpc.id,
        routes: [
          {
            cidrBlock: '0.0.0.0/0',
            gatewayId: igw.id,
          },
        ],
        tags: { Name: `${namePrefix}-public-rt`, ManagedBy: 'infraweav' },
      });

      // --- Private Route Table ---
      const privateRouteTable = new aws.ec2.RouteTable(`${namePrefix}-private-rt`, {
        vpcId: vpc.id,
        tags: { Name: `${namePrefix}-private-rt`, ManagedBy: 'infraweav' },
      });

      // --- Subnets ---
      const publicSubnetIds: pulumi.Output<string>[] = [];
      const privateSubnetIds: pulumi.Output<string>[] = [];

      for (const [i, subnetDef] of netConfig.subnets.entries()) {
        const subnet = new aws.ec2.Subnet(`${namePrefix}-subnet-${i}`, {
          vpcId: vpc.id,
          cidrBlock: subnetDef.cidr,
          availabilityZone: subnetDef.az,
          mapPublicIpOnLaunch: subnetDef.public,
          tags: {
            Name: `${namePrefix}-${subnetDef.public ? 'public' : 'private'}-${i}`,
            ManagedBy: 'infraweav',
          },
        });

        const routeTable = subnetDef.public ? publicRouteTable : privateRouteTable;
        new aws.ec2.RouteTableAssociation(`${namePrefix}-rta-${i}`, {
          subnetId: subnet.id,
          routeTableId: routeTable.id,
        });

        if (subnetDef.public) {
          publicSubnetIds.push(subnet.id);
        } else {
          privateSubnetIds.push(subnet.id);
        }
      }

      // --- Optional NAT Gateway for private subnets ---
      if (netConfig.enableNatGateway && publicSubnetIds.length > 0) {
        const eip = new aws.ec2.Eip(`${namePrefix}-nat-eip`, {
          domain: 'vpc',
          tags: { Name: `${namePrefix}-nat-eip`, ManagedBy: 'infraweav' },
        });

        const natGw = new aws.ec2.NatGateway(`${namePrefix}-nat-gw`, {
          allocationId: eip.id,
          subnetId: publicSubnetIds[0],
          tags: { Name: `${namePrefix}-nat-gw`, ManagedBy: 'infraweav' },
        });

        new aws.ec2.Route(`${namePrefix}-private-nat-route`, {
          routeTableId: privateRouteTable.id,
          destinationCidrBlock: '0.0.0.0/0',
          natGatewayId: natGw.id,
        });
      }

      // --- Default Security Group ---
      const securityGroup = new aws.ec2.SecurityGroup(`${namePrefix}-default-sg`, {
        vpcId: vpc.id,
        description: `Default security group for ${namePrefix}`,
        ingress: [
          {
            protocol: '-1',
            fromPort: 0,
            toPort: 0,
            self: true,
            description: 'Allow all traffic within SG',
          },
        ],
        egress: [
          {
            protocol: '-1',
            fromPort: 0,
            toPort: 0,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'Allow all outbound',
          },
        ],
        tags: { Name: `${namePrefix}-default-sg`, ManagedBy: 'infraweav' },
      });

      // --- Outputs ---
      return {
        vpcId: vpc.id,
        publicSubnetIds: pulumi.output(publicSubnetIds),
        privateSubnetIds: pulumi.output(privateSubnetIds),
        securityGroupId: securityGroup.id,
        internetGatewayId: igw.id,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['vpcId']?.value as string ?? '',
      status: 'available',
      endpoints: {},
      providerMetadata: {
        vpcId: outputs['vpcId']?.value ?? '',
        publicSubnetIds: outputs['publicSubnetIds']?.value ?? [],
        privateSubnetIds: outputs['privateSubnetIds']?.value ?? [],
        securityGroupId: outputs['securityGroupId']?.value ?? '',
        internetGatewayId: outputs['internetGatewayId']?.value ?? '',
      },
    };
  },
};

export default awsNetworkingModule;
