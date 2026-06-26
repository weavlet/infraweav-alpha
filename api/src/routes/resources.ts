import { Hono } from 'hono';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { db, schema } from '../db/index.js';
import { eq, and } from 'drizzle-orm';
import { getConnectionWithCredentials } from './connections.js';
import { resolveProvider, resolveActions } from '../providers/index.js';
import { createAndRunStack, destroyStack, refreshStack } from '../providers/pulumi.js';
import { logActivity } from '../services/activity.js';
import type { CloudProvider, ResourceCategory, ResourceConfig } from '../providers/types.js';
import type { AppEnv } from '../lib/hono-types.js';

// Legacy GCP SDK imports for backward compat with pre-Pulumi resources
import * as gcpCompute from '../services/gcp/compute.js';
import { DEFAULT_VM_CONFIG } from '../lib/constants.js';

const resources = new Hono<AppEnv>();

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const CATEGORIES: [ResourceCategory, ...ResourceCategory[]] = [
  'vm', 'database', 'networking', 'storage', 'containers', 'serverless', 'queues',
];

const baseCreateSchema = z.object({
  connectionId: z.string(),
  name: z.string().min(1).max(63).regex(/^[a-z][a-z0-9-]*$/, 'Name must start with lowercase letter and contain only lowercase letters, numbers, and hyphens'),
  category: z.enum(CATEGORIES).default('vm'),
  region: z.string().optional(),
});

// VM-specific fields (backward compat)
const vmFields = z.object({
  zone: z.string().optional(),
  machineType: z.string().optional(),
  imageFamily: z.string().optional(),
  imageProject: z.string().optional(),
  diskSizeGb: z.number().min(10).max(500).optional(),
  tags: z.array(z.string()).optional(),
  sshPublicKey: z.string().optional(),
  startupScript: z.string().optional(),
  // AWS VM
  instanceType: z.string().optional(),
  ami: z.string().optional(),
  volumeSizeGb: z.number().optional(),
  // Azure VM
  vmSize: z.string().optional(),
  imagePublisher: z.string().optional(),
  imageOffer: z.string().optional(),
  imageSku: z.string().optional(),
  osDiskSizeGb: z.number().optional(),
  adminUsername: z.string().optional(),
  adminPassword: z.string().optional(),
});

// Database fields
const dbFields = z.object({
  engine: z.string().optional(),
  version: z.string().optional(),
  engineVersion: z.string().optional(),
  tier: z.string().optional(),
  instanceClass: z.string().optional(),
  skuName: z.string().optional(),
  storageSizeGb: z.number().optional(),
  allocatedStorageGb: z.number().optional(),
  highAvailability: z.boolean().optional(),
  multiAz: z.boolean().optional(),
  dbName: z.string().optional(),
  masterUsername: z.string().optional(),
  masterPassword: z.string().optional(),
  adminUsername: z.string().optional(),
  adminPassword: z.string().optional(),
});

// Networking fields
const networkFields = z.object({
  cidrBlock: z.string().optional(),
  addressSpace: z.string().optional(),
  subnets: z.array(z.record(z.unknown())).optional(),
  allowedPorts: z.array(z.number()).optional(),
  enableNatGateway: z.boolean().optional(),
});

// Storage fields
const storageFields = z.object({
  location: z.string().optional(),
  storageClass: z.string().optional(),
  publicAccess: z.boolean().optional(),
  versioning: z.boolean().optional(),
  acl: z.string().optional(),
  encryption: z.boolean().optional(),
  kind: z.string().optional(),
  containerName: z.string().optional(),
});

// Container fields
const containerFields = z.object({
  mode: z.string().optional(),
  nodeCount: z.number().optional(),
  image: z.string().optional(),
  port: z.number().optional(),
  minInstances: z.number().optional(),
  maxInstances: z.number().optional(),
  memory: z.union([z.string(), z.number()]).optional(),
  cpu: z.union([z.string(), z.number()]).optional(),
  desiredCount: z.number().optional(),
  nodeInstanceType: z.string().optional(),
  kubernetesVersion: z.string().optional(),
});

// Serverless fields
const serverlessFields = z.object({
  runtime: z.string().optional(),
  entryPoint: z.string().optional(),
  handler: z.string().optional(),
  sourceUrl: z.string().optional(),
  trigger: z.string().optional(),
  triggerResource: z.string().optional(),
  timeout: z.number().optional(),
  memorySize: z.number().optional(),
  environment: z.record(z.string()).optional(),
  runtimeVersion: z.string().optional(),
  codeS3Bucket: z.string().optional(),
  codeS3Key: z.string().optional(),
});

// Queue fields
const queueFields = z.object({
  type: z.string().optional(),
  fifo: z.boolean().optional(),
  messageRetentionDuration: z.string().optional(),
  messageRetentionSeconds: z.number().optional(),
  ackDeadlineSeconds: z.number().optional(),
  visibilityTimeoutSeconds: z.number().optional(),
  createSubscription: z.boolean().optional(),
  subscriptionName: z.string().optional(),
  maxSizeInMegabytes: z.number().optional(),
});

const createSchema = baseCreateSchema
  .merge(vmFields)
  .merge(dbFields)
  .merge(networkFields)
  .merge(storageFields)
  .merge(containerFields)
  .merge(serverlessFields)
  .merge(queueFields);

const actionSchema = z.object({
  action: z.enum(['start', 'stop', 'restart', 'scale']),
  scaleConfig: z.record(z.unknown()).optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function serializeRow(r: typeof schema.resources.$inferSelect) {
  return {
    ...r,
    metadata: r.metadata ? JSON.parse(r.metadata) : null,
    outputs: r.outputs ? JSON.parse(r.outputs) : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function buildResourceConfig(
  parsed: z.infer<typeof createSchema>,
  provider: CloudProvider,
  region: string,
): ResourceConfig {
  return {
    ...parsed,
    provider,
    category: parsed.category as ResourceCategory,
    region,
  } as ResourceConfig;
}

// ---------------------------------------------------------------------------
// GET /resources - List all resources
// ---------------------------------------------------------------------------
resources.get('/', async (c) => {
  const connectionId = c.req.query('connectionId');
  const category = c.req.query('category');

  let rows;
  if (connectionId && category) {
    rows = await db.query.resources.findMany({
      where: and(
        eq(schema.resources.connectionId, connectionId),
        eq(schema.resources.type, category),
      ),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  } else if (connectionId) {
    rows = await db.query.resources.findMany({
      where: eq(schema.resources.connectionId, connectionId),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  } else if (category) {
    rows = await db.query.resources.findMany({
      where: eq(schema.resources.type, category),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  } else {
    rows = await db.query.resources.findMany({
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  }

  return c.json(rows.map(serializeRow));
});

// ---------------------------------------------------------------------------
// GET /resources/:id - Get single resource
// ---------------------------------------------------------------------------
resources.get('/:id', async (c) => {
  const row = await db.query.resources.findFirst({
    where: eq(schema.resources.id, c.req.param('id')),
  });
  if (!row) throw new Error('Resource not found');
  return c.json(serializeRow(row));
});

// ---------------------------------------------------------------------------
// POST /resources - Create a resource (any category, any provider)
// ---------------------------------------------------------------------------
resources.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createSchema.parse(body);
  const category = parsed.category;

  const conn = await getConnectionWithCredentials(parsed.connectionId);
  const provider = conn.provider as CloudProvider;
  const actor = c.get('actor') || 'dashboard';

  // Determine region
  const region = parsed.region
    || parsed.zone?.replace(/-[a-z]$/, '')
    || (conn.providerConfig ? JSON.parse(conn.providerConfig).defaultRegion : null)
    || 'us-central1';

  await logActivity({
    connectionId: conn.id,
    action: `${category}.create`,
    actor,
    status: 'in_progress',
    message: `Creating ${category} "${parsed.name}" in ${region}`,
  });

  const id = nanoid();
  const now = new Date();

  try {
    // Resolve the provider module
    const providerModule = await resolveProvider(provider, category);
    const config = buildResourceConfig(parsed, provider, region);
    const program = providerModule.buildProgram(config);

    // Run Pulumi stack
    const upResult = await createAndRunStack(
      id,
      provider,
      conn.credentialsJson,
      region,
      program,
    );

    // Extract outputs
    const outputs = providerModule.getOutputs(upResult.outputs);

    // Store in database
    await db.insert(schema.resources).values({
      id,
      connectionId: conn.id,
      providerResourceId: outputs.providerResourceId || parsed.name,
      type: category,
      name: parsed.name,
      status: outputs.status || 'running',
      region,
      zone: (parsed as any).zone || '',
      machineType: (parsed as any).machineType || (parsed as any).instanceType || (parsed as any).vmSize || '',
      metadata: JSON.stringify({
        ...outputs.providerMetadata,
        provider,
        category,
      }),
      pulumiStack: `infraweav-${id}`,
      outputs: JSON.stringify(outputs),
      createdAt: now,
      updatedAt: now,
    });

    await logActivity({
      connectionId: conn.id,
      resourceId: id,
      action: `${category}.create`,
      actor,
      status: 'success',
      message: `Created ${category} "${parsed.name}" (${outputs.endpoints ? Object.values(outputs.endpoints).join(', ') : 'ready'})`,
    });

    return c.json({
      id,
      connectionId: conn.id,
      providerResourceId: outputs.providerResourceId || parsed.name,
      type: category,
      name: parsed.name,
      status: outputs.status || 'running',
      region,
      zone: (parsed as any).zone || '',
      machineType: (parsed as any).machineType || (parsed as any).instanceType || (parsed as any).vmSize || '',
      metadata: { ...outputs.providerMetadata, provider, category },
      outputs,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }, 201);

  } catch (error: any) {
    // Try to clean up the failed stack
    try { await destroyStack(id); } catch {}

    await logActivity({
      connectionId: conn.id,
      action: `${category}.create`,
      actor,
      status: 'failed',
      message: `Failed to create ${category} "${parsed.name}": ${error.message}`,
    });
    throw error;
  }
});

// ---------------------------------------------------------------------------
// PATCH /resources/:id - Perform action (start/stop/restart/scale)
// ---------------------------------------------------------------------------
resources.patch('/:id', async (c) => {
  const body = await c.req.json();
  const parsed = actionSchema.parse(body);

  const row = await db.query.resources.findFirst({
    where: eq(schema.resources.id, c.req.param('id')),
  });
  if (!row) throw new Error('Resource not found');

  const conn = await getConnectionWithCredentials(row.connectionId);
  const provider = conn.provider as CloudProvider;
  const category = row.type as ResourceCategory;
  const actor = c.get('actor') || 'dashboard';

  // Try provider actions module
  const actionModule = await resolveActions(provider, category);

  if (!actionModule) {
    throw new Error(`Actions not supported for ${provider}:${category}`);
  }

  const metadata = row.metadata ? JSON.parse(row.metadata) : {};
  const actionFn = actionModule[parsed.action as keyof typeof actionModule] as
    | ((creds: string, id: string, meta: Record<string, unknown>) => Promise<void>)
    | undefined;

  if (!actionFn) {
    throw new Error(`Action "${parsed.action}" not supported for ${provider}:${category}`);
  }

  await actionFn(conn.credentialsJson, row.providerResourceId, {
    ...metadata,
    zone: row.zone,
    region: row.region,
    scaleConfig: parsed.scaleConfig,
  });

  const statusMap: Record<string, string> = {
    start: 'running',
    stop: 'stopped',
    restart: 'running',
  };
  const newStatus = statusMap[parsed.action] || row.status;
  const now = new Date();

  await db
    .update(schema.resources)
    .set({ status: newStatus, updatedAt: now })
    .where(eq(schema.resources.id, row.id));

  await logActivity({
    connectionId: row.connectionId,
    resourceId: row.id,
    action: `${category}.${parsed.action}`,
    actor,
    status: 'success',
    message: `${parsed.action} ${category} "${row.name}"`,
  });

  return c.json({
    ...serializeRow({ ...row, status: newStatus, updatedAt: now }),
  });
});

// ---------------------------------------------------------------------------
// DELETE /resources/:id - Delete resource
// ---------------------------------------------------------------------------
resources.delete('/:id', async (c) => {
  const row = await db.query.resources.findFirst({
    where: eq(schema.resources.id, c.req.param('id')),
  });
  if (!row) throw new Error('Resource not found');

  const conn = await getConnectionWithCredentials(row.connectionId);
  const actor = c.get('actor') || 'dashboard';
  const category = row.type as ResourceCategory;

  try {
    if (row.pulumiStack) {
      // Pulumi-managed resource — destroy the stack
      await destroyStack(row.id);
    } else {
      // Legacy: direct SDK delete (GCP VMs only)
      await gcpCompute.deleteInstance(
        conn.credentialsJson,
        conn.projectId,
        row.zone,
        row.providerResourceId,
      );
    }
  } catch (error: any) {
    if (!error.message?.includes('was not found') && !error.message?.includes('not found')) {
      throw error;
    }
  }

  await db.delete(schema.resources).where(eq(schema.resources.id, row.id));

  await logActivity({
    connectionId: row.connectionId,
    resourceId: row.id,
    action: `${category}.delete`,
    actor,
    status: 'success',
    message: `Deleted ${category} "${row.name}"`,
  });

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// POST /resources/:id/refresh - Refresh resource state from cloud
// ---------------------------------------------------------------------------
resources.post('/:id/refresh', async (c) => {
  const row = await db.query.resources.findFirst({
    where: eq(schema.resources.id, c.req.param('id')),
  });
  if (!row) throw new Error('Resource not found');

  if (!row.pulumiStack) {
    throw new Error('Resource is not managed by Pulumi — use sync instead');
  }

  const conn = await getConnectionWithCredentials(row.connectionId);
  const provider = conn.provider as CloudProvider;
  const category = row.type as ResourceCategory;

  const providerModule = await resolveProvider(provider, category);
  const config = { name: row.name, connectionId: conn.id, provider, category, region: row.region } as ResourceConfig;
  const program = providerModule.buildProgram(config);

  await refreshStack(row.id, provider, conn.credentialsJson, row.region, program);

  const now = new Date();
  await db
    .update(schema.resources)
    .set({ updatedAt: now })
    .where(eq(schema.resources.id, row.id));

  return c.json({ success: true, refreshedAt: now.toISOString() });
});

// ---------------------------------------------------------------------------
// POST /resources/sync - Sync resources from cloud (legacy GCP)
// ---------------------------------------------------------------------------
resources.post('/sync', async (c) => {
  const connections = await db.query.cloudConnections.findMany({
    where: eq(schema.cloudConnections.status, 'active'),
  });

  let synced = 0;

  for (const conn of connections) {
    if (conn.provider !== 'gcp') continue; // Only GCP sync supported for now

    const credentialsJson = (await import('../services/encryption.js')).decrypt(
      conn.credentialsEncrypted
    );
    const instances = await gcpCompute.listInstances(credentialsJson, conn.projectId);

    for (const inst of instances) {
      const existing = await db.query.resources.findFirst({
        where: and(
          eq(schema.resources.connectionId, conn.id),
          eq(schema.resources.providerResourceId, inst.name)
        ),
      });

      const region = inst.zone.replace(/-[a-z]$/, '');
      const now = new Date();

      if (existing) {
        await db
          .update(schema.resources)
          .set({
            status: inst.status,
            metadata: JSON.stringify({
              externalIp: inst.externalIp,
              internalIp: inst.internalIp,
            }),
            updatedAt: now,
          })
          .where(eq(schema.resources.id, existing.id));
      } else {
        await db.insert(schema.resources).values({
          id: nanoid(),
          connectionId: conn.id,
          providerResourceId: inst.name,
          type: 'vm',
          name: inst.name,
          status: inst.status,
          region,
          zone: inst.zone,
          machineType: inst.machineType,
          metadata: JSON.stringify({
            externalIp: inst.externalIp,
            internalIp: inst.internalIp,
          }),
          createdAt: now,
          updatedAt: now,
        });
      }
      synced++;
    }
  }

  return c.json({ synced });
});

export default resources;
