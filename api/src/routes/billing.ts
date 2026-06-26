import { Hono } from 'hono';
import { getConnectionWithCredentials } from './connections.js';
import { getBillingInfo } from '../services/gcp/billing.js';

const billing = new Hono();

// GET /billing/:connectionId - Get billing info
billing.get('/:connectionId', async (c) => {
  const conn = await getConnectionWithCredentials(c.req.param('connectionId'));
  const info = await getBillingInfo(conn.credentialsJson, conn.projectId);
  return c.json(info);
});

export default billing;
