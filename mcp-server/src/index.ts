import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerListConnections } from './tools/list-connections.js';
import { registerCheckCredits } from './tools/check-credits.js';
import { registerListResources } from './tools/list-resources.js';
import { registerCreateVM } from './tools/create-vm.js';
import { registerResourceAction } from './tools/resource-action.js';
import { registerDeployApp } from './tools/deploy-app.js';
import { registerGetActivity } from './tools/get-activity.js';
import { registerCreateDatabase } from './tools/create-database.js';
import { registerCreateNetwork } from './tools/create-network.js';
import { registerCreateStorage } from './tools/create-storage.js';
import { registerCreateContainer } from './tools/create-container.js';
import { registerDeployServerless } from './tools/deploy-serverless.js';
import { registerCreateQueue } from './tools/create-queue.js';

const server = new McpServer({
  name: 'infraweav',
  version: '0.1.0',
});

// Register all tools
registerListConnections(server);
registerCheckCredits(server);
registerListResources(server);
registerCreateVM(server);
registerResourceAction(server);
registerDeployApp(server);
registerGetActivity(server);
registerCreateDatabase(server);
registerCreateNetwork(server);
registerCreateStorage(server);
registerCreateContainer(server);
registerDeployServerless(server);
registerCreateQueue(server);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('InfraWeave MCP server running on stdio');
}

main().catch(console.error);
