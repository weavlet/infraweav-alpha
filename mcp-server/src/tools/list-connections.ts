import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { apiFetch } from '../lib/api.js';

export function registerListConnections(server: McpServer) {
  server.tool(
    'list_connections',
    'List all connected cloud providers and their details',
    {},
    async () => {
      const connections = await apiFetch<any[]>('/connections');
      return {
        content: [
          {
            type: 'text' as const,
            text: connections.length === 0
              ? 'No cloud connections found. The user needs to connect a cloud provider through the InfraWeave dashboard first.'
              : JSON.stringify(connections, null, 2),
          },
        ],
      };
    }
  );
}
