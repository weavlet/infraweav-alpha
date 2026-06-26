import { Hono } from 'hono';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { createHash, randomBytes } from 'crypto';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';

const apiKeys = new Hono();

const createSchema = z.object({
  name: z.string().min(1),
});

// POST /api-keys - Generate a new API key
apiKeys.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = createSchema.parse(body);

  const id = nanoid();
  const rawKey = `iw_${randomBytes(24).toString('hex')}`;
  const keyHash = createHash('sha256').update(rawKey).digest('hex');
  const keyPrefix = rawKey.slice(0, 11); // "iw_" + 8 chars

  await db.insert(schema.apiKeys).values({
    id,
    name: parsed.name,
    keyHash,
    keyPrefix,
    createdAt: new Date(),
  });

  // Return the raw key ONLY on creation
  return c.json(
    {
      id,
      name: parsed.name,
      key: rawKey,
      keyPrefix,
    },
    201
  );
});

// GET /api-keys - List all API keys
apiKeys.get('/', async (c) => {
  const rows = await db.query.apiKeys.findMany({
    orderBy: (t, { desc }) => [desc(t.createdAt)],
  });

  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      keyPrefix: r.keyPrefix,
      createdAt: r.createdAt.toISOString(),
      lastUsedAt: r.lastUsedAt?.toISOString() || null,
    }))
  );
});

// DELETE /api-keys/:id - Delete an API key
apiKeys.delete('/:id', async (c) => {
  const row = await db.query.apiKeys.findFirst({
    where: eq(schema.apiKeys.id, c.req.param('id')),
  });
  if (!row) throw new Error('API key not found');

  await db.delete(schema.apiKeys).where(eq(schema.apiKeys.id, row.id));
  return c.json({ success: true });
});

export default apiKeys;
