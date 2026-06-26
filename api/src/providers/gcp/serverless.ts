import type { ProviderModule, ProviderOutputs, GcpServerlessConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpServerlessModule: ProviderModule = {
  buildProgram(config) {
    const fnConfig = config as GcpServerlessConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: fnConfig.region,
      });

      // Source archive bucket and object (user provides the sourceUrl to a GCS archive)
      const sourceBucket = new gcp.storage.Bucket(
        `${fnConfig.name}-source`,
        {
          name: `${fnConfig.name}-source-${Date.now()}`,
          location: fnConfig.region,
          forceDestroy: true,
          uniformBucketLevelAccess: true,
        },
        { provider },
      );

      const sourceObject = new gcp.storage.BucketObject(
        `${fnConfig.name}-source-zip`,
        {
          name: 'function-source.zip',
          bucket: sourceBucket.name,
          source: fnConfig.sourceUrl
            ? new pulumi.asset.RemoteAsset(fnConfig.sourceUrl)
            : new pulumi.asset.StringAsset('// placeholder'),
        },
        { provider, dependsOn: [sourceBucket] },
      );

      // Build event trigger config
      const eventTrigger =
        fnConfig.trigger !== 'http' && fnConfig.triggerResource
          ? {
              eventType:
                fnConfig.trigger === 'pubsub'
                  ? 'google.cloud.pubsub.topic.v1.messagePublished'
                  : 'google.cloud.storage.object.v1.finalized',
              pubsubTopic:
                fnConfig.trigger === 'pubsub' ? fnConfig.triggerResource : undefined,
              eventFilters:
                fnConfig.trigger === 'storage'
                  ? [{ attribute: 'bucket', value: fnConfig.triggerResource }]
                  : undefined,
            }
          : undefined;

      const fn = new gcp.cloudfunctionsv2.Function(
        fnConfig.name,
        {
          name: fnConfig.name,
          location: fnConfig.region,
          buildConfig: {
            runtime: fnConfig.runtime,
            entryPoint: fnConfig.entryPoint,
            source: {
              storageSource: {
                bucket: sourceBucket.name,
                object: sourceObject.name,
              },
            },
          },
          serviceConfig: {
            maxInstanceCount: 10,
            minInstanceCount: 0,
            availableMemory: fnConfig.memory || '256Mi',
            timeoutSeconds: fnConfig.timeout || 60,
          },
          ...(eventTrigger ? { eventTrigger } : {}),
        },
        { provider, dependsOn: [sourceObject] },
      );

      // For HTTP functions, allow unauthenticated invocations
      if (fnConfig.trigger === 'http') {
        new gcp.cloudfunctionsv2.FunctionIamMember(
          `${fnConfig.name}-invoker`,
          {
            cloudFunction: fn.name,
            location: fnConfig.region,
            role: 'roles/cloudfunctions.invoker',
            member: 'allUsers',
          },
          { provider, dependsOn: [fn] },
        );
      }

      return {
        functionName: fn.name,
        functionUrl: fn.serviceConfig.apply((sc) => sc?.uri ?? ''),
        state: fn.state,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['functionName']?.value as string,
      status: (outputs['state']?.value as string) || 'active',
      endpoints: {
        functionUrl: (outputs['functionUrl']?.value as string) || '',
      },
    };
  },
};

export default gcpServerlessModule;
