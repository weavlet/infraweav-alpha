import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerGetActivity(server: McpServer) {
  server.tool(
    'get_activity',
    'Get recent activity logs showing all actions taken on the infrastructure',
    { limit: z.number().default(20).describe('Number of activity entries to return') },
    async ({ limit }) => {
      const logs = await apiFetch<any[]>(`/activity?limit=${limit}`);
      return {
        content: [
          {
            type: 'text' as const,
            text: logs.length === 0
              ? 'No activity logs found.'
              : JSON.stringify(logs, null, 2),
          },
        ],
      };
    }
  );
}
