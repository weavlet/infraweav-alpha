import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateStorage(server: McpServer) {
  server.tool(
    'create_storage',
    'Create a cloud storage bucket or blob container (GCS, S3, Azure Blob). Supports storage class, versioning, and access controls.',
    {
      connectionId: z.string().describe('The connection ID to create the storage under'),
      name: z.string().describe('Bucket or container name (globally unique, lowercase, letters, numbers, hyphens)'),
      location: z.string().optional().describe('Storage location (e.g., "US", "EU", "us-central1")'),
      storageClass: z.string().optional().describe('Storage class (e.g., "STANDARD", "NEARLINE", "COLDLINE", "INTELLIGENT_TIERING")'),
      versioning: z.boolean().optional().describe('Enable object versioning'),
      publicAccess: z.boolean().optional().describe('Allow public access to objects (default: false)'),
      region: z.string().optional().describe('Cloud region for the storage resource'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'storage' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Storage created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
