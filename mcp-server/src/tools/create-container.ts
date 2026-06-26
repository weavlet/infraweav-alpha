import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateContainer(server: McpServer) {
  server.tool(
    'create_container',
    'Create a container workload — supports GKE, Cloud Run, ECS, EKS, and AKS. Use for deploying containerized applications or provisioning Kubernetes clusters.',
    {
      connectionId: z.string().describe('The connection ID to create the container resource under'),
      name: z.string().describe('Container resource name (lowercase, letters, numbers, hyphens)'),
      mode: z.enum(['gke', 'cloud-run', 'ecs', 'eks', 'aks']).describe('Container platform mode'),
      nodeCount: z.number().optional().describe('Number of nodes for Kubernetes clusters (GKE, EKS, AKS)'),
      image: z.string().optional().describe('Container image to deploy (e.g., "gcr.io/my-project/my-app:latest")'),
      port: z.number().optional().describe('Port the container listens on'),
      machineType: z.string().optional().describe('Machine type for cluster nodes (e.g., "e2-medium", "t3.medium")'),
      region: z.string().optional().describe('Cloud region for the container resource'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'containers' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Container resource created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
