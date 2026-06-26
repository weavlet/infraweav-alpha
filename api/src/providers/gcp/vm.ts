import type { ProviderModule, ProviderOutputs, GcpVmConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpVmModule: ProviderModule = {
  buildProgram(config) {
    const vmConfig = config as GcpVmConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: vmConfig.region,
      });

      const metadata: Record<string, string> = {};
      if (vmConfig.sshPublicKey) {
        metadata['ssh-keys'] = `infraweav:${vmConfig.sshPublicKey}`;
      }
      if (vmConfig.startupScript) {
        metadata['startup-script'] = vmConfig.startupScript;
      }

      const instance = new gcp.compute.Instance(
        vmConfig.name,
        {
          name: vmConfig.name,
          machineType: vmConfig.machineType,
          zone: vmConfig.zone,
          bootDisk: {
            initializeParams: {
              image: `projects/${vmConfig.imageProject}/global/images/family/${vmConfig.imageFamily}`,
              size: vmConfig.diskSizeGb,
              type: 'pd-standard',
            },
          },
          networkInterfaces: [
            {
              network: 'default',
              accessConfigs: [{ /* ephemeral external IP */ }],
            },
          ],
          tags: vmConfig.tags,
          metadata,
        },
        { provider },
      );

      return {
        name: instance.name,
        zone: instance.zone,
        machineType: instance.machineType,
        externalIp: instance.networkInterfaces.apply(
          (nis) => nis[0]?.accessConfigs?.[0]?.natIp ?? '',
        ),
        internalIp: instance.networkInterfaces.apply(
          (nis) => nis[0]?.networkIp ?? '',
        ),
        selfLink: instance.selfLink,
        instanceId: instance.instanceId,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['name']?.value as string,
      status: 'running',
      endpoints: {
        externalIp: (outputs['externalIp']?.value as string) || '',
        internalIp: (outputs['internalIp']?.value as string) || '',
      },
      providerMetadata: {
        zone: outputs['zone']?.value as string,
        machineType: outputs['machineType']?.value as string,
        selfLink: outputs['selfLink']?.value as string,
        instanceId: outputs['instanceId']?.value as string,
      },
    };
  },
};

export default gcpVmModule;
