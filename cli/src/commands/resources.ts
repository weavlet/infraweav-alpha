import { Command } from 'commander';
import { ApiClient } from '../lib/api.js';
import { printTable, printError, colorStatus } from '../lib/output.js';

export function registerResourcesCommands(program: Command) {
  program
    .command('resources')
    .description('List all resources across all types')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .option('--category <category>', 'Filter by category (vm, database, networking, storage, containers, serverless, queues)')
    .action(async (opts: { connection?: string; category?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams();
      if (opts.connection) params.set('connectionId', opts.connection);
      if (opts.category) params.set('category', opts.category);
      const query = params.toString();
      const path = query ? `/resources?${query}` : '/resources';
      const resources = await api.get<any[]>(path);

      if (resources.length === 0) {
        printError('No resources found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Type', 'Status', 'Connection', 'Created'],
        resources.map((r) => [
          r.id,
          r.name,
          r.category || r.type || '--',
          colorStatus(r.status),
          r.connectionId || '--',
          r.createdAt || '--',
        ])
      );
    });
}
