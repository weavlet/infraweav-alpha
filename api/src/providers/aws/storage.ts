// ---------------------------------------------------------------------------
// AWS Storage (S3) provider module
// ---------------------------------------------------------------------------

import type { ProviderModule, ProviderOutputs, AwsStorageConfig, ResourceConfig } from '../types.js';
import type { OutputValue } from '@pulumi/pulumi/automation/index.js';
import { STORAGE_DEFAULTS } from './constants.js';

const awsStorageModule: ProviderModule = {
  buildProgram(config: ResourceConfig) {
    const storageConfig = config as AwsStorageConfig;

    return async () => {
      const aws = await import('@pulumi/aws');

      const namePrefix = storageConfig.name;

      // --- S3 Bucket ---
      const bucket = new aws.s3.BucketV2(`${namePrefix}-bucket`, {
        forceDestroy: true,
        tags: { Name: namePrefix, ManagedBy: 'infraweav' },
      });

      // --- Versioning ---
      if (storageConfig.versioning ?? STORAGE_DEFAULTS.versioning) {
        new aws.s3.BucketVersioningV2(`${namePrefix}-versioning`, {
          bucket: bucket.id,
          versioningConfiguration: {
            status: 'Enabled',
          },
        });
      }

      // --- Encryption ---
      if (storageConfig.encryption ?? STORAGE_DEFAULTS.encryption) {
        new aws.s3.BucketServerSideEncryptionConfigurationV2(`${namePrefix}-encryption`, {
          bucket: bucket.id,
          rules: [
            {
              applyServerSideEncryptionByDefault: {
                sseAlgorithm: 'AES256',
              },
            },
          ],
        });
      }

      // --- Public Access Block ---
      const isPrivate = (storageConfig.acl ?? STORAGE_DEFAULTS.acl) === 'private';
      new aws.s3.BucketPublicAccessBlock(`${namePrefix}-public-access`, {
        bucket: bucket.id,
        blockPublicAcls: isPrivate,
        blockPublicPolicy: isPrivate,
        ignorePublicAcls: isPrivate,
        restrictPublicBuckets: isPrivate,
      });

      // --- Outputs ---
      return {
        bucketId: bucket.id,
        bucketName: bucket.bucket,
        bucketArn: bucket.arn,
        bucketDomainName: bucket.bucketDomainName,
        bucketRegionalDomainName: bucket.bucketRegionalDomainName,
      };
    };
  },

  getOutputs(outputs: Record<string, OutputValue>): ProviderOutputs {
    return {
      providerResourceId: outputs['bucketId']?.value as string ?? '',
      status: 'available',
      endpoints: {
        bucketDomainName: outputs['bucketDomainName']?.value as string ?? '',
        bucketRegionalDomainName: outputs['bucketRegionalDomainName']?.value as string ?? '',
      },
      providerMetadata: {
        bucketName: outputs['bucketName']?.value ?? '',
        bucketArn: outputs['bucketArn']?.value ?? '',
      },
    };
  },
};

export default awsStorageModule;
