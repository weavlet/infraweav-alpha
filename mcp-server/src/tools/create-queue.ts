import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiFetch } from '../lib/api.js';

export function registerCreateQueue(server: McpServer) {
  server.tool(
    'create_queue',
    'Create a message queue or pub/sub topic (SQS, SNS, Pub/Sub, Azure Service Bus). Use for asynchronous messaging and event-driven architectures.',
    {
      connectionId: z.string().describe('The connection ID to create the queue under'),
      name: z.string().describe('Queue or topic name (lowercase, letters, numbers, hyphens)'),
      type: z
        .enum(['sqs', 'sns', 'pubsub', 'service-bus'])
        .optional()
        .describe('Queue type — inferred from the connection provider if omitted'),
      fifo: z.boolean().optional().describe('Enable FIFO (first-in-first-out) ordering (SQS, Service Bus)'),
      messageRetentionDuration: z.string().optional().describe('Message retention duration (e.g., "604800s" for 7 days)'),
      region: z.string().optional().describe('Cloud region for the queue'),
    },
    async (params) => {
      const result = await apiFetch<any>('/resources', {
        method: 'POST',
        body: JSON.stringify({ ...params, category: 'queues' }),
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: `Queue created successfully!\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    }
  );
}
