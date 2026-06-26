import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateDatabase(server: McpServer) {
  server.tool(
    'create_database',
    'Create a managed database instance (PostgreSQL or MySQL) on GCP, AWS, or Azure. Supports provider-specific options like instance class, SKU, and high availability.',
    {
      connectionId: z.string().describe('The connection ID to create the database under'),
      name: z.string().describe('Database instance name (lowercase, letters, numbers, hyphens)'),
      engine: z.enum(['postgres', 'mysql']).describe('Database engine'),
      version: z.string().optional().describe('Engine version (e.g., "14" for Postgres, "8.0" for MySQL)'),
      tier: z.string().optional().describe('GCP tier (e.g., "db-f1-micro", "db-custom-2-8192")'),
      storageSizeGb: z.number().optional().describe('Storage size in GB'),
      highAvailability: z.boolean().optional().describe('Enable high availability / multi-AZ deployment'),
      region: z.string().optional().describe('Cloud region (e.g., "us-central1", "us-east-1", "eastus")'),
      // AWS-specific
      instanceClass: z.string().optional().describe('AWS RDS instance class (e.g., "db.t3.micro")'),
      allocatedStorageGb: z.number().optional().describe('AWS RDS allocated storage in GB'),
      dbName: z.string().optional().describe('AWS RDS initial database name'),
      masterUsername: z.string().optional().describe('AWS RDS master username'),
      masterPassword: z.string().optional().describe('AWS RDS master password'),
      // Azure-specific
      skuName: z.string().optional().describe('Azure SKU name (e.g., "GP_Gen5_2")'),
      adminUsername: z.string().optional().describe('Azure admin username'),
      adminPassword: z.string().optional().describe('Azure admin password'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'database' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Database created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
