import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerListResources(server: McpServer) {
  server.tool(
    'list_resources',
    'List all infrastructure resources (VMs, databases, networks, storage, containers, serverless functions, queues). Supports filtering by connection and resource category.',
    {
      connectionId: z.string().optional().describe('Optional connection ID to filter resources by a specific cloud connection'),
      category: z
        .enum(['vm', 'database', 'networking', 'storage', 'containers', 'serverless', 'queues'])
        .optional()
        .describe('Optional resource category to filter by'),
    },
    async ({ connectionId, category }) => {
      const params = new URLSearchParams();
      if (connectionId) params.set('connectionId', connectionId);
      if (category) params.set('category', category);
      const query = params.toString();
      const path = query ? `/resources?${query}` : '/resources';
      const resources = await apiFetch<any[]>(path);
      return {
        content: [
          {
            type: 'text' as const,
            text: resources.length === 0
              ? 'No resources found.'
              : JSON.stringify(resources, null, 2),
          },
        ],
      };
    }
  );
}
