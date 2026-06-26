// ---------------------------------------------------------------------------
// AWS VM (EC2) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsVmConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { VM_DEFAULTS } from './constants.js';

const awsVmModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const vmConfig = config as AwsVmConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = vmConfig.name;

      // --- Security Group ---
      const securityGroup = new aws.ec2.SecurityGroup(`${namePrefix}-sg`, {
        description: `Security group for ${namePrefix}`,
        ingress: [
          // SSH
          {
            protocol: 'tcp',
            fromPort: 22,
            toPort: 22,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'SSH',
          },
          // HTTP
          {
            protocol: 'tcp',
            fromPort: 80,
            toPort: 80,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'HTTP',
          },
          // HTTPS
          {
            protocol: 'tcp',
            fromPort: 443,
            toPort: 443,
            cidrBlocks: ['0.0.0.0/0'],
            description: 'HTTPS',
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
        tags: { Name: `${namePrefix}-sg`, ManagedBy: 'infraweav' },
      });

      // --- AMI lookup (Ubuntu LTS if not specified) ---
      let ami: string | pulumi.Output<string>;
      if (vmConfig.ami) {
        ami = vmConfig.ami;
      } else {
        const ubuntuAmi = aws.ec2.getAmi({
          mostRecent: true,
          owners: ['099720109477'], // Canonical
          filters: [
            { name: 'name', values: ['ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*'] },
            { name: 'virtualization-type', values: ['hvm'] },
          ],
        });
        ami = pulumi.output(ubuntuAmi).apply(a => a.id);
      }

      // --- EC2 Instance ---
      const instance = new aws.ec2.Instance(`${namePrefix}-instance`, {
        ami,
        instanceType: vmConfig.instanceType || VM_DEFAULTS.instanceType,
        vpcSecurityGroupIds: [securityGroup.id],
        keyName: vmConfig.keyPairName,
        subnetId: vmConfig.subnetId,
        rootBlockDevice: {
          volumeSize: vmConfig.volumeSizeGb || VM_DEFAULTS.volumeSizeGb,
          volumeType: 'gp3',
          deleteOnTermination: true,
        },
        tags: { Name: namePrefix, ManagedBy: 'infraweav' },
      });

      // --- Outputs ---
      return {
        instanceId: instance.id,
        publicIp: instance.publicIp,
        publicDns: instance.publicDns,
        privateIp: instance.privateIp,
        securityGroupId: securityGroup.id,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['instanceId']?.value as string ?? '',
      status: 'running',
      endpoints: {
        publicIp: outputs['publicIp']?.value as string ?? '',
        publicDns: outputs['publicDns']?.value as string ?? '',
        ssh: `ssh ubuntu@${outputs['publicIp']?.value ?? ''}`,
      },
      providerMetadata: {
        privateIp: outputs['privateIp']?.value ?? '',
        securityGroupId: outputs['securityGroupId']?.value ?? '',
      },
    };
  },
};

export default awsVmModule;
