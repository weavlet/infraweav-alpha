import { db, schema } from '../db/index.js';
import { nanoid } from 'nanoid';
import type { ActivityLogEntry } from '../lib/types.js';

export async function logActivity(entry: ActivityLogEntry): Promise<string> {
  const statusIcon = entry.status === 'success' ? '✓' : entry.status === 'failed' ? '✗' : '⟳';
  console.log(`[${entry.actor}] ${statusIcon} ${entry.action}: ${entry.message || ''}`);

  const id = nanoid();
  await db.insert(schema.activityLogs).values({
    id,
    connectionId: entry.connectionId ?? null,
    resourceId: entry.resourceId ?? null,
    action: entry.action,
    actor: entry.actor,
    status: entry.status,
    message: entry.message ?? null,
    metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
    createdAt: new Date(),
  });
  return id;
}
