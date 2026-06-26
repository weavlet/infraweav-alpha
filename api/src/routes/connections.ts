import { Hono } from 'hono';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';
import { encrypt, decrypt } from '../services/encryption.js';
import { validateServiceAccountKey, testGCPAuth } from '../services/gcp/auth.js';
import { logActivity } from '../services/activity.js';
import type { CloudProvider } from '../providers/types.js';
import type { AppEnv } from '../lib/hono-types.js';

const connections = new Hono<AppEnv>();

// ---------------------------------------------------------------------------
// Zod schemas per provider
// ---------------------------------------------------------------------------

const gcpCreateSchema = z.object({
  displayName: z.string().min(1),
  provider: z.literal('gcp'),
  credentials: z.record(z.unknown()),
  providerConfig: z.object({
    defaultRegion: z.string().optional(),
  }).optional(),
});

const awsCreateSchema = z.object({
  displayName: z.string().min(1),
  provider: z.literal('aws'),
  credentials: z.object({
    accessKeyId: z.string().min(1),
    secretAccessKey: z.string().min(1),
    region: z.string().min(1),
    sessionToken: z.string().optional(),
  }),
  providerConfig: z.object({
    defaultRegion: z.string().optional(),
  }).optional(),
});

const azureCreateSchema = z.object({
  displayName: z.string().min(1),
  provider: z.literal('azure'),
  credentials: z.object({
    tenantId: z.string().min(1),
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
    subscriptionId: z.string().min(1),
  }),
  providerConfig: z.object({
    defaultRegion: z.string().optional(),
    resourceGroup: z.string().optional(),
  }).optional(),
});

const createSchema = z.discriminatedUnion('provider', [
  gcpCreateSchema,
  awsCreateSchema,
  azureCreateSchema,
]);

// ---------------------------------------------------------------------------
// Provider-specific validation
// ---------------------------------------------------------------------------

async function validateAndPrepare(parsed: z.infer<typeof createSchema>): Promise<{
  credentialsJson: string;
  projectId: string;
  providerLabel: string;
}> {
  switch (parsed.provider) {
    case 'gcp': {
      const saKey = validateServiceAccountKey(parsed.credentials as Record<string, unknown>);
      const credentialsJson = JSON.stringify(parsed.credentials);
      await testGCPAuth(credentialsJson);
      return {
        credentialsJson,
        projectId: saKey.project_id,
        providerLabel: `GCP project ${saKey.project_id}`,
      };
    }
    case 'aws': {
      const credentialsJson = JSON.stringify(parsed.credentials);
      // AWS validation: we'll validate on first resource creation
      // A full validation would call STS GetCallerIdentity but requires @aws-sdk/client-sts
      return {
        credentialsJson,
        projectId: `aws-${parsed.credentials.accessKeyId.slice(-4)}`,
        providerLabel: `AWS account (key ...${parsed.credentials.accessKeyId.slice(-4)})`,
      };
    }
    case 'azure': {
      const credentialsJson = JSON.stringify(parsed.credentials);
      return {
        credentialsJson,
        projectId: parsed.credentials.subscriptionId,
        providerLabel: `Azure subscription ${parsed.credentials.subscriptionId.slice(0, 8)}...`,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// POST /connections - Create a new connection
// ---------------------------------------------------------------------------
connections.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createSchema.parse(body);

  const { credentialsJson, projectId, providerLabel } = await validateAndPrepare(parsed);

  const id = nanoid();
  const now = new Date();
  await db.insert(schema.cloudConnections).values({
    id,
    provider: parsed.provider,
    projectId,
    displayName: parsed.displayName,
    credentialsEncrypted: encrypt(credentialsJson),
    status: 'active',
    providerConfig: parsed.providerConfig ? JSON.stringify(parsed.providerConfig) : null,
    createdAt: now,
    updatedAt: now,
  });

  await logActivity({
    connectionId: id,
    action: 'connection.create',
    actor: c.get('actor') || 'dashboard',
    status: 'success',
    message: `Connected ${providerLabel}`,
  });

  return c.json(
    {
      id,
      provider: parsed.provider,
      projectId,
      displayName: parsed.displayName,
      status: 'active',
      providerConfig: parsed.providerConfig || null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    201,
  );
});

// ---------------------------------------------------------------------------
// GET /connections - List all connections
// ---------------------------------------------------------------------------
connections.get('/', async (c) => {
  const provider = c.req.query('provider');
  let rows;

  if (provider) {
    rows = await db.query.cloudConnections.findMany({
      where: eq(schema.cloudConnections.provider, provider),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  } else {
    rows = await db.query.cloudConnections.findMany({
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  }

  return c.json(
    rows.map((r) => ({
      id: r.id,
      provider: r.provider,
      projectId: r.projectId,
      displayName: r.displayName,
      status: r.status,
      providerConfig: r.providerConfig ? JSON.parse(r.providerConfig) : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  );
});

// ---------------------------------------------------------------------------
// GET /connections/:id - Get a single connection
// ---------------------------------------------------------------------------
connections.get('/:id', async (c) => {
  const row = await db.query.cloudConnections.findFirst({
    where: eq(schema.cloudConnections.id, c.req.param('id')),
  });
  if (!row) throw new Error('Connection not found');

  return c.json({
    id: row.id,
    provider: row.provider,
    projectId: row.projectId,
    displayName: row.displayName,
    status: row.status,
    providerConfig: row.providerConfig ? JSON.parse(row.providerConfig) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
});

// ---------------------------------------------------------------------------
// DELETE /connections/:id - Delete a connection
// ---------------------------------------------------------------------------
connections.delete('/:id', async (c) => {
  const row = await db.query.cloudConnections.findFirst({
    where: eq(schema.cloudConnections.id, c.req.param('id')),
  });
  if (!row) throw new Error('Connection not found');

  await db.delete(schema.cloudConnections).where(eq(schema.cloudConnections.id, row.id));

  await logActivity({
    connectionId: row.id,
    action: 'connection.delete',
    actor: c.get('actor') || 'dashboard',
    status: 'success',
    message: `Disconnected ${row.provider.toUpperCase()} ${row.projectId}`,
  });

  return c.json({ success: true });
});

export default connections;

// ---------------------------------------------------------------------------
// Helper exported for other routes to get decrypted credentials
// ---------------------------------------------------------------------------
export async function getConnectionWithCredentials(connectionId: string) {
  const row = await db.query.cloudConnections.findFirst({
    where: eq(schema.cloudConnections.id, connectionId),
  });
  if (!row) throw new Error('Connection not found');
  if (row.status !== 'active') throw new Error('Connection is not active');

  return {
    ...row,
    credentialsJson: decrypt(row.credentialsEncrypted),
  };
}
