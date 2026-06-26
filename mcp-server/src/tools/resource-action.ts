import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerResourceAction(server: McpServer) {
  server.tool(
    'resource_action',
    'Perform an action on any infrastructure resource (VM, database, container, etc.): start, stop, restart, delete, or scale.',
    {
      resourceId: z.string().describe('The resource ID to act on'),
      action: z.enum(['start', 'stop', 'restart', 'delete', 'scale']).describe('Action to perform on the resource'),
    },
    async ({ resourceId, action }) => {
      if (action === 'delete') {
        await apiFetch(`/resources/${resourceId}`, { method: 'DELETE' });
        return {
          content: [{ type: 'text' as const, text: `Resource ${resourceId} deleted successfully.` }],
        };
      }

      const result = await apiFetch<any>(`/resources/${resourceId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });

      const labels: Record<string, string> = {
        start: 'started',
        stop: 'stopped',
        restart: 'restarted',
        scale: 'scaled',
      };

      return {
        content: [
          {
            type: 'text' as const,
            text: `Resource ${labels[action]} successfully.\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
