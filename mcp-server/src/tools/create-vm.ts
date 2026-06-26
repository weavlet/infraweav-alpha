import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateVM(server: McpServer) {
  server.tool(
    'create_vm',
    'Create a new virtual machine on GCP. Returns the VM details including external IP.',
    {
      connectionId: z.string().describe('The connection ID to create the VM under'),
      name: z.string().describe('VM name (lowercase, letters, numbers, hyphens)'),
      zone: z.string().default('us-central1-a').describe('GCP zone'),
      machineType: z.string().default('e2-micro').describe('Machine type (e.g., e2-micro, e2-small)'),
      imageFamily: z.string().default('ubuntu-2204-lts').describe('Image family'),
      imageProject: z.string().default('ubuntu-os-cloud').describe('Image project'),
      diskSizeGb: z.number().default(20).describe('Disk size in GB'),
      sshPublicKey: z.string().optional().describe('SSH public key to add to the VM'),
      startupScript: z.string().optional().describe('Startup script to run on boot'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'vm' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `VM created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
