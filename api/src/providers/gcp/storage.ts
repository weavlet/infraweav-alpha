import type { ProviderModule, ProviderOutputs, GcpStorageConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpStorageModule: ProviderModule = {
  buildProgram(config) {
    const storageConfig = config as GcpStorageConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: storageConfig.region,
      });

      const bucket = new gcp.storage.Bucket(
        storageConfig.name,
        {
          name: storageConfig.name,
          location: storageConfig.location,
          storageClass: storageConfig.storageClass,
          forceDestroy: true,
          uniformBucketLevelAccess: true,
          versioning: {
            enabled: storageConfig.versioning ?? false,
          },
        },
        { provider },
      );

      // Optionally make the bucket publicly readable
      if (storageConfig.publicAccess) {
        new gcp.storage.BucketIAMMember(
          `${storageConfig.name}-public`,
          {
            bucket: bucket.name,
            role: 'roles/storage.objectViewer',
            member: 'allUsers',
          },
          { provider, dependsOn: [bucket] },
        );
      }

      return {
        bucketName: bucket.name,
        bucketUrl: pulumi.interpolate`gs://${bucket.name}`,
        selfLink: bucket.selfLink,
        location: bucket.location,
        storageClass: bucket.storageClass,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['bucketName']?.value as string,
      status: 'active',
      endpoints: {
        bucketUrl: (outputs['bucketUrl']?.value as string) || '',
        selfLink: (outputs['selfLink']?.value as string) || '',
      },
      providerMetadata: {
        location: outputs['location']?.value as string,
        storageClass: outputs['storageClass']?.value as string,
      },
    };
  },
};

export default gcpStorageModule;
