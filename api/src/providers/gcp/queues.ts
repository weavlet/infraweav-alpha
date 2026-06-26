import type { ProviderModule, ProviderOutputs, GcpQueuesConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';

const gcpQueuesModule: ProviderModule = {
  buildProgram(config) {
    const qConfig = config as GcpQueuesConfig;

    return async () => {
      const gcp = await import('@pulumi/gcp');

      const provider = new gcp.Provider('gcp-provider', {
        project: new pulumi.Config('gcp').require('project'),
        credentials: new pulumi.Config('gcp').requireSecret('credentials'),
        region: qConfig.region,
      });

      // Create Pub/Sub topic
      const topic = new gcp.pubsub.Topic(
        qConfig.name,
        {
          name: qConfig.name,
          messageRetentionDuration: qConfig.messageRetentionDuration || '604800s',
        },
        { provider },
      );

      let subscriptionName: pulumi.Output<string> | undefined;

      // Optionally create a subscription
      if (qConfig.createSubscription !== false) {
        const subName = qConfig.subscriptionName || `${qConfig.name}-sub`;
        const subscription = new gcp.pubsub.Subscription(
          subName,
          {
            name: subName,
            topic: topic.name,
            ackDeadlineSeconds: qConfig.ackDeadlineSeconds || 10,
            messageRetentionDuration: qConfig.messageRetentionDuration || '604800s',
          },
          { provider, dependsOn: [topic] },
        );

        subscriptionName = subscription.name;
      }

      return {
        topicName: topic.name,
        topicId: topic.id,
        ...(subscriptionName !== undefined ? { subscriptionName } : {}),
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['topicName']?.value as string,
      status: 'active',
      endpoints: {
        topicId: (outputs['topicId']?.value as string) || '',
      },
      providerMetadata: {
        subscriptionName: (outputs['subscriptionName']?.value as string) || undefined,
      },
    };
  },
};

export default gcpQueuesModule;
