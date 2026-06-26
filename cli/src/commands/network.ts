import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerNetworkCommands(program: Command) {
  const network = program.command('network').description('Manage networks');

  network
    .command('create')
    .description('Create a new network / VPC')
    .requiredOption('--name <name>', 'Network name')
    .requiredOption('--connection <id>', 'Connection ID')
    .requiredOption('--cidr <cidr>', 'CIDR block (e.g. 10.0.0.0/16)')
    .option('--subnets <cidrs...>', 'Subnet CIDR blocks')
    .action(async (opts) => {
      const spinner = ora(`Creating network "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'networking',
          connectionId: opts.connection,
          name: opts.name,
          cidr: opts.cidr,
          ...(opts.subnets && { subnets: opts.subnets }),
        });
        spinner.stop();
        printSuccess(`Created network "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['CIDR', result.cidr || opts.cidr],
            ['Status', result.status],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create network');
      }
    });

  network
    .command('list')
    .description('List networks')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'networking' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No networks found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'CIDR', 'Status'],
        resources.map((r) => [
          r.id,
          r.name,
          r.cidr || '--',
          colorStatus(r.status),
        ])
      );
    });

  network
    .command('info <id>')
    .description('Show network details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['CIDR', r.cidr || '--'],
          ['Status', colorStatus(r.status)],
          ['Subnets', r.subnets ? r.subnets.join(', ') : '--'],
          ['Created', r.createdAt],
        ]
      );
    });

  network
    .command('delete <id>')
    .description('Delete a network')
    .action(async (id: string) => {
      const spinner = ora('Deleting network...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Network deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete network');
      }
    });
}
