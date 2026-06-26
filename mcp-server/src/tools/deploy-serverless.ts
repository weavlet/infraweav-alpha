import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerDeployServerless(server: McpServer) {
  server.tool(
    'deploy_serverless',
    'Deploy a serverless function (Cloud Functions, AWS Lambda, Azure Functions). Supports multiple runtimes and trigger types.',
    {
      connectionId: z.string().describe('The connection ID to deploy the function under'),
      name: z.string().describe('Function name (lowercase, letters, numbers, hyphens)'),
      runtime: z.string().describe('Runtime environment (e.g., "nodejs20", "python312", "go122", "dotnet8")'),
      entryPoint: z.string().optional().describe('Function entry point (GCP Cloud Functions)'),
      handler: z.string().optional().describe('Handler path (AWS Lambda, e.g., "index.handler")'),
      trigger: z.string().optional().describe('Trigger type (e.g., "http", "pubsub", "s3", "timer")'),
      sourceUrl: z.string().optional().describe('URL to the function source archive (zip)'),
      timeout: z.number().optional().describe('Function timeout in seconds'),
      region: z.string().optional().describe('Cloud region for the function'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'serverless' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Serverless function deployed successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
