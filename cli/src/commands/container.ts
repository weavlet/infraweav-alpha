import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerContainerCommands(program: Command) {
  const container = program.command('container').description('Manage container services');

  container
    .command('create')
    .description('Create a container cluster or service')
    .requiredOption('--name <name>', 'Service / cluster name')
    .requiredOption('--connection <id>', 'Connection ID')
    .requiredOption('--mode <mode>', 'Container mode (gke, ecs, aks, cloud-run)')
    .option('--node-count <count>', 'Number of nodes (for cluster modes)', '3')
    .option('--image <image>', 'Container image (for cloud-run / service modes)')
    .option('--port <port>', 'Container port')
    .action(async (opts) => {
      const spinner = ora(`Creating container service "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'containers',
          connectionId: opts.connection,
          name: opts.name,
          mode: opts.mode,
          nodeCount: parseInt(opts.nodeCount),
          ...(opts.image && { image: opts.image }),
          ...(opts.port && { port: parseInt(opts.port) }),
        });
        spinner.stop();
        printSuccess(`Created container service "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Mode', result.mode || opts.mode],
            ['Status', result.status],
            ['Nodes', String(result.nodeCount || opts.nodeCount)],
            ['Endpoint', result.metadata?.endpoint || 'pending'],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create container service');
      }
    });

  container
    .command('list')
    .description('List container services')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'containers' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No container services found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Mode', 'Status', 'Nodes'],
        resources.map((r) => [
          r.id,
          r.name,
          r.mode || '--',
          colorStatus(r.status),
          String(r.nodeCount || '--'),
        ])
      );
    });

  container
    .command('info <id>')
    .description('Show container service details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Mode', r.mode || '--'],
          ['Status', colorStatus(r.status)],
          ['Nodes', String(r.nodeCount || '--')],
          ['Image', r.image || '--'],
          ['Port', r.port ? String(r.port) : '--'],
          ['Endpoint', r.metadata?.endpoint || '--'],
          ['Created', r.createdAt],
        ]
      );
    });

  container
    .command('delete <id>')
    .description('Delete a container service')
    .action(async (id: string) => {
      const spinner = ora('Deleting container service...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Container service deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete container service');
      }
    });
}
