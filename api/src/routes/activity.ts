import { Hono } from 'hono';
import { db, schema } from '../db/index.js';
import { eq, desc } from 'drizzle-orm';

const activity = new Hono();

// GET /activity - List activity logs
activity.get('/', async (c) => {
  const limit = parseInt(c.req.query('limit') || '50', 10);
  const offset = parseInt(c.req.query('offset') || '0', 10);
  const connectionId = c.req.query('connectionId');

  let rows;
  if (connectionId) {
    rows = await db.query.activityLogs.findMany({
      where: eq(schema.activityLogs.connectionId, connectionId),
      orderBy: [desc(schema.activityLogs.createdAt)],
      limit,
      offset,
    });
  } else {
    rows = await db.query.activityLogs.findMany({
      orderBy: [desc(schema.activityLogs.createdAt)],
      limit,
      offset,
    });
  }

  return c.json(
    rows.map((r) => ({
      ...r,
      metadata: r.metadata ? JSON.parse(r.metadata) : null,
      createdAt: r.createdAt.toISOString(),
    }))
  );
});

export default activity;
