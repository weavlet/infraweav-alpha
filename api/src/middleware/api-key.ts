import { createMiddleware } from 'hono/factory';
import { createHash } from 'crypto';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../lib/hono-types.js';

export const apiKeyAuth = createMiddleware<AppEnv>(async (c, next) => {
  // Skip auth for dashboard requests (no API key = dashboard user)
  const apiKey = c.req.header('X-Api-Key');
  if (!apiKey) {
    // Dashboard requests don't need API key auth for MVP
    c.set('actor', c.req.header('X-Actor') || 'dashboard');
    await next();
    return;
  }

  const keyHash = createHash('sha256').update(apiKey).digest('hex');
  const found = await db.query.apiKeys.findFirst({
    where: eq(schema.apiKeys.keyHash, keyHash),
  });

  if (!found) {
    return c.json({ error: 'Invalid API key' }, 401);
  }

  // Update last used timestamp
  await db
    .update(schema.apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(schema.apiKeys.id, found.id));

  c.set('actor', c.req.header('X-Actor') || 'api');
  await next();
});
