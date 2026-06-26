// ---------------------------------------------------------------------------
// AWS Queues (SQS / SNS) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsQueuesConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import * as pulumi from '@pulumi/pulumi';
import { QUEUES_DEFAULTS } from './constants.js';

const awsQueuesModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const queuesConfig = config as AwsQueuesConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = queuesConfig.name;

      if (queuesConfig.type === 'sns') {
        // ---------------------------------------------------------------
        // SNS Topic
        // ---------------------------------------------------------------
        const fifo = queuesConfig.fifo ?? false;
        const topicName = fifo ? `${namePrefix}.fifo` : namePrefix;

        const topic = new aws.sns.Topic(`${namePrefix}-topic`, {
          name: topicName,
          fifoTopic: fifo,
          tags: { Name: namePrefix, ManagedBy: 'infraweav' },
        });

        return {
          topicArn: topic.arn,
          topicName: topic.name,
          resourceType: 'sns' as const,
        };

      } else {
        // ---------------------------------------------------------------
        // SQS Queue (default)
        // ---------------------------------------------------------------
        const fifo = queuesConfig.fifo ?? QUEUES_DEFAULTS.fifo;
        const queueName = fifo ? `${namePrefix}.fifo` : namePrefix;

        const queue = new aws.sqs.Queue(`${namePrefix}-queue`, {
          name: queueName,
          fifoQueue: fifo,
          contentBasedDeduplication: fifo ? true : undefined,
          visibilityTimeoutSeconds:
            queuesConfig.visibilityTimeoutSeconds ?? QUEUES_DEFAULTS.visibilityTimeoutSeconds,
          messageRetentionSeconds:
            queuesConfig.messageRetentionSeconds ?? QUEUES_DEFAULTS.messageRetentionSeconds,
          tags: { Name: namePrefix, ManagedBy: 'infraweav' },
        });

        // Dead-letter queue
        const dlq = new aws.sqs.Queue(`${namePrefix}-dlq`, {
          name: fifo ? `${namePrefix}-dlq.fifo` : `${namePrefix}-dlq`,
          fifoQueue: fifo,
          messageRetentionSeconds: 1209600, // 14 days
          tags: { Name: `${namePrefix}-dlq`, ManagedBy: 'infraweav' },
        });

        new aws.sqs.RedrivePolicy(`${namePrefix}-redrive`, {
          queueUrl: queue.url,
          redrivePolicy: pulumi.interpolate`${dlq.arn}`.apply((dlqArn) =>
            JSON.stringify({
              deadLetterTargetArn: dlqArn,
              maxReceiveCount: 5,
            }),
          ),
        });

        return {
          queueUrl: queue.url,
          queueArn: queue.arn,
          queueName: queue.name,
          dlqUrl: dlq.url,
          dlqArn: dlq.arn,
          resourceType: 'sqs' as const,
        };
      }
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    const resourceType = outputs['resourceType']?.value as string ?? 'sqs';

    if (resourceType === 'sns') {
      return {
        providerResourceId: outputs['topicArn']?.value as string ?? '',
        status: 'active',
        endpoints: {
          topicArn: outputs['topicArn']?.value as string ?? '',
        },
        providerMetadata: {
          topicName: outputs['topicName']?.value ?? '',
          resourceType: 'sns',
        },
      };
    }

    return {
      providerResourceId: outputs['queueArn']?.value as string ?? '',
      status: 'active',
      endpoints: {
        queueUrl: outputs['queueUrl']?.value as string ?? '',
      },
      providerMetadata: {
        queueName: outputs['queueName']?.value ?? '',
        dlqUrl: outputs['dlqUrl']?.value ?? '',
        dlqArn: outputs['dlqArn']?.value ?? '',
        resourceType: 'sqs',
      },
    };
  },
};

export default awsQueuesModule;
