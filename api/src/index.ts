import 'dotenv/config';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { apiKeyAuth } from './middleware/api-key.js';
import { errorHandler } from './middleware/error-handler.js';
import type { AppEnv } from './lib/hono-types.js';
import health from './routes/health.js';
import connections from './routes/connections.js';
import resources from './routes/resources.js';
import billing from './routes/billing.js';
import activity from './routes/activity.js';
import apiKeys from './routes/api-keys.js';
import deployRoute from './routes/deploy.js';
import { migrate } from './db/migrate.js';
import { initProviders } from './providers/index.js';

const app = new Hono<AppEnv>();

// Global middleware
app.use('*', cors());
app.use('*', apiKeyAuth);
app.onError(errorHandler);

// Routes
app.route('/health', health);
app.route('/connections', connections);
app.route('/resources', resources);
app.route('/billing', billing);
app.route('/activity', activity);
app.route('/api-keys', apiKeys);
app.route('/deploy', deployRoute);

// Run migrations, init providers, and start server
const port = parseInt(process.env.PORT || '4000', 10);

migrate();
await initProviders();

console.log(`InfraWeave API starting on port ${port}`);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`InfraWeave API running at http://localhost:${info.port}`);
});

export default app;
