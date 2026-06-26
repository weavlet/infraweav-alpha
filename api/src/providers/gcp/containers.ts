import type { ProviderModule, ProviderOutputs, GcpContainersConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { CLOUD_RUN_DEFAULTS } from './constants.js';

const gcpContainersModule: ProviderModule = {
  buildProgram(config) {
    const ctrConfig = config as GcpContainersConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: ctrConfig.region,
      });

      if (ctrConfig.mode === 'gke') {
        // ----- GKE Cluster -----
        const cluster = new gcp.container.Cluster(
          ctrConfig.name,
          {
            name: ctrConfig.name,
            location: ctrConfig.region,
            initialNodeCount: ctrConfig.nodeCount ?? 3,
            nodeConfig: {
              machineType: ctrConfig.machineType ?? 'e2-standard-4',
              oauthScopes: ['https://www.googleapis.com/auth/cloud-platform'],
            },
            deletionProtection: false,
          },
          { provider },
        );

        return {
          mode: 'gke' as const,
          clusterName: cluster.name,
          clusterEndpoint: cluster.endpoint,
          clusterCaCertificate: cluster.masterAuth.apply(
            (auth) => auth.clusterCaCertificate ?? '',
          ),
          selfLink: cluster.selfLink,
        };
      } else {
        // ----- Cloud Run Service -----
        if (!ctrConfig.image) {
          throw new Error('image is required for cloud-run mode');
        }

        const service = new gcp.cloudrunv2.Service(
          ctrConfig.name,
          {
            name: ctrConfig.name,
            location: ctrConfig.region,
            template: {
              scaling: {
                minInstanceCount: ctrConfig.minInstances ?? CLOUD_RUN_DEFAULTS.minInstances,
                maxInstanceCount: ctrConfig.maxInstances ?? CLOUD_RUN_DEFAULTS.maxInstances,
              },
              containers: [
                {
                  image: ctrConfig.image,
                  ports: [{ containerPort: ctrConfig.port ?? CLOUD_RUN_DEFAULTS.port }] as any,
                  resources: {
                    limits: {
                      memory: ctrConfig.memory ?? CLOUD_RUN_DEFAULTS.memory,
                      cpu: ctrConfig.cpu ?? CLOUD_RUN_DEFAULTS.cpu,
                    },
                  },
                },
              ],
            },
          },
          { provider },
        );

        // Allow unauthenticated access
        new gcp.cloudrunv2.ServiceIamMember(
          `${ctrConfig.name}-invoker`,
          {
            name: service.name,
            location: ctrConfig.region,
            role: 'roles/run.invoker',
            member: 'allUsers',
          },
          { provider, dependsOn: [service] },
        );

        return {
          mode: 'cloud-run' as const,
          serviceName: service.name,
          serviceUrl: service.uri,
        };
      }
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    const mode = outputs['mode']?.value as string;

    if (mode === 'gke') {
      return {
        providerResourceId: outputs['clusterName']?.value as string,
        status: 'running',
        endpoints: {
          clusterEndpoint: (outputs['clusterEndpoint']?.value as string) || '',
        },
        providerMetadata: {
          mode: 'gke',
          clusterCaCertificate: outputs['clusterCaCertificate']?.value as string,
          selfLink: outputs['selfLink']?.value as string,
        },
      };
    }

    return {
      providerResourceId: outputs['serviceName']?.value as string,
      status: 'running',
      endpoints: {
        serviceUrl: (outputs['serviceUrl']?.value as string) || '',
      },
      providerMetadata: {
        mode: 'cloud-run',
      },
    };
  },
};

export default gcpContainersModule;
