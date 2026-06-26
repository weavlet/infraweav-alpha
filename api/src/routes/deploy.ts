import { Hono } from 'hono';
import { z } from 'zod';
import { deploy } from '../services/deploy.js';
import type { AppEnv } from '../lib/hono-types.js';

const deployRoute = new Hono<AppEnv>();

const deploySchema = z.object({
  connectionId: z.string(),
  appName: z.string().min(1).max(40),
  gitRepoUrl: z.string().url().optional(),
  localPath: z.string().optional(),
  branch: z.string().default('main'),
  port: z.number().default(3000),
  envVars: z.record(z.string()).optional(),
  machineType: z.string().default('e2-small'),
  zone: z.string().default('us-central1-a'),
}).refine(
  (data) => data.gitRepoUrl || data.localPath,
  { message: 'Either gitRepoUrl or localPath is required' }
);

// POST /deploy - Full deployment orchestration
deployRoute.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = deploySchema.parse(body);
  const actor = c.get('actor') || 'dashboard';

  const result = await deploy(parsed, actor);
  return c.json(result, 201);
});

export default deployRoute;
