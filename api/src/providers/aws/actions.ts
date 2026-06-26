// ---------------------------------------------------------------------------
// AWS imperative actions (start / stop / restart / scale)
// ---------------------------------------------------------------------------
//
// These actions use the AWS SDK directly (not Pulumi) for imperative operations.
// Currently structured with TODOs since @aws-sdk/client-ec2 and @aws-sdk/client-rds
// are not installed yet. Install them with:
//   npm install @aws-sdk/client-ec2 @aws-sdk/client-rds
//
// ---------------------------------------------------------------------------

import type { ActionModule, AwsCredentials } from '../types.js';

function parseCredentials(credentialsJson: string): AwsCredentials {
  return JSON.parse(credentialsJson) as AwsCredentials;
}

// ---------------------------------------------------------------------------
// EC2 actions
// ---------------------------------------------------------------------------

export const vmActions: ActionModule = {
  async start(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { EC2Client, StartInstancesCommand } = await import('@aws-sdk/client-ec2');
      const client = new EC2Client({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new StartInstancesCommand({ InstanceIds: [providerResourceId] }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        // TODO: @aws-sdk/client-ec2 not installed — install to enable EC2 actions
        throw new Error('EC2 actions require @aws-sdk/client-ec2. Install with: npm install @aws-sdk/client-ec2');
      }
      throw err;
    }
  },

  async stop(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { EC2Client, StopInstancesCommand } = await import('@aws-sdk/client-ec2');
      const client = new EC2Client({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new StopInstancesCommand({ InstanceIds: [providerResourceId] }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        throw new Error('EC2 actions require @aws-sdk/client-ec2. Install with: npm install @aws-sdk/client-ec2');
      }
      throw err;
    }
  },

  async restart(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { EC2Client, RebootInstancesCommand } = await import('@aws-sdk/client-ec2');
      const client = new EC2Client({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new RebootInstancesCommand({ InstanceIds: [providerResourceId] }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        throw new Error('EC2 actions require @aws-sdk/client-ec2. Install with: npm install @aws-sdk/client-ec2');
      }
      throw err;
    }
  },
};

// ---------------------------------------------------------------------------
// RDS actions
// ---------------------------------------------------------------------------

export const databaseActions: ActionModule = {
  async start(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { RDSClient, StartDBInstanceCommand } = await import('@aws-sdk/client-rds');
      const client = new RDSClient({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new StartDBInstanceCommand({ DBInstanceIdentifier: providerResourceId }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        throw new Error('RDS actions require @aws-sdk/client-rds. Install with: npm install @aws-sdk/client-rds');
      }
      throw err;
    }
  },

  async stop(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { RDSClient, StopDBInstanceCommand } = await import('@aws-sdk/client-rds');
      const client = new RDSClient({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new StopDBInstanceCommand({ DBInstanceIdentifier: providerResourceId }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        throw new Error('RDS actions require @aws-sdk/client-rds. Install with: npm install @aws-sdk/client-rds');
      }
      throw err;
    }
  },

  async restart(credentials: string, providerResourceId: string, _metadata: Record<string, unknown>) {
    const creds = parseCredentials(credentials);
    try {
      const { RDSClient, RebootDBInstanceCommand } = await import('@aws-sdk/client-rds');
      const client = new RDSClient({
        region: creds.region,
        credentials: {
          accessKeyId: creds.accessKeyId,
          secretAccessKey: creds.secretAccessKey,
          ...(creds.sessionToken ? { sessionToken: creds.sessionToken } : {}),
        },
      });
      await client.send(new RebootDBInstanceCommand({ DBInstanceIdentifier: providerResourceId }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('Cannot find module')) {
        throw new Error('RDS actions require @aws-sdk/client-rds. Install with: npm install @aws-sdk/client-rds');
      }
      throw err;
    }
  },
};
