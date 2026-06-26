import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCheckCredits(server: McpServer) {
  server.tool(
    'check_credits',
    'Check billing status and credits for a cloud connection',
    { connectionId: z.string().describe('The connection ID to check billing for') },
    async ({ connectionId }) => {
      const billing = await apiFetch<any>(`/billing/${connectionId}`);
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(billing, null, 2),
          },
        ],
      };
    }
  );
}
