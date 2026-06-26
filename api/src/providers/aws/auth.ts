// ---------------------------------------------------------------------------
// AWS credential validation helpers
// ---------------------------------------------------------------------------

import type { AwsCredentials } from '../types.js';
import { AWS_REGIONS } from './constants.js';

/**
 * Validate that the required AWS credential fields are present.
 * Throws if any field is missing or if the region is unsupported.
 */
export function validateCredentials(credentials: unknown): asserts credentials is AwsCredentials {
  const creds = credentials as Record<string, unknown>;

  if (!creds.accessKeyId || typeof creds.accessKeyId !== 'string') {
    throw new Error('AWS credentials missing required field: accessKeyId');
  }

  if (!creds.secretAccessKey || typeof creds.secretAccessKey !== 'string') {
    throw new Error('AWS credentials missing required field: secretAccessKey');
  }

  if (!creds.region || typeof creds.region !== 'string') {
    throw new Error('AWS credentials missing required field: region');
  }

  if (!AWS_REGIONS.includes(creds.region as any)) {
    throw new Error(`Unsupported AWS region: ${creds.region}. Supported regions: ${AWS_REGIONS.join(', ')}`);
  }
}

/**
 * Test AWS credentials by calling STS GetCallerIdentity.
 * Uses a lightweight HTTPS request to avoid requiring the full AWS SDK at module level.
 *
 * Returns the account ID and ARN on success, throws on failure.
 */
export async function testCredentials(credentials: AwsCredentials): Promise<{
  accountId: string;
  arn: string;
}> {
  // Dynamic import — only pulled when actually testing
  // Uses @aws-sdk/client-sts if available, otherwise falls back to a signed fetch
  try {
    const { STSClient, GetCallerIdentityCommand } = await import('@aws-sdk/client-sts');

    const client = new STSClient({
      region: credentials.region,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
        ...(credentials.sessionToken ? { sessionToken: credentials.sessionToken } : {}),
      },
    });

    const response = await client.send(new GetCallerIdentityCommand({}));

    if (!response.Account || !response.Arn) {
      throw new Error('STS GetCallerIdentity returned incomplete response');
    }

    return {
      accountId: response.Account,
      arn: response.Arn,
    };
  } catch (err: unknown) {
    // If it's an import error (SDK not installed), provide a helpful message
    if (err instanceof Error && err.message.includes('Cannot find module')) {
      throw new Error(
        'AWS SDK (@aws-sdk/client-sts) is not installed. ' +
        'Install it with: npm install @aws-sdk/client-sts',
      );
    }
    throw err;
  }
}
