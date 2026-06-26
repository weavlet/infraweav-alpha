import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateNetwork(server: McpServer) {
  server.tool(
    'create_network',
    'Create a virtual network (VPC/VNet) with subnets and optional firewall rules. Works across GCP, AWS, and Azure.',
    {
      connectionId: z.string().describe('The connection ID to create the network under'),
      name: z.string().describe('Network name (lowercase, letters, numbers, hyphens)'),
      cidrBlock: z.string().describe('Primary CIDR block (e.g., "10.0.0.0/16")'),
      subnets: z
        .array(
          z.object({
            name: z.string().describe('Subnet name'),
            cidrBlock: z.string().describe('Subnet CIDR block (e.g., "10.0.1.0/24")'),
            region: z.string().optional().describe('Subnet region or availability zone'),
          })
        )
        .describe('List of subnets to create within the network'),
      allowedPorts: z
        .array(z.number())
        .optional()
        .describe('Ports to allow inbound (e.g., [22, 80, 443])'),
      region: z.string().optional().describe('Cloud region for the network'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'networking' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Network created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
