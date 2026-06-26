import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerVmCommands(program: Command) {
  program
    .command('vms')
    .description('List all VMs')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams();
      if (opts.connection) params.set('connectionId', opts.connection);
      params.set('category', 'vm');
      const path = `/resources?${params.toString()}`;
      const resources = await api.get<any[]>(path);

      if (resources.length === 0) {
        printError('No VMs found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Status', 'Zone', 'Type', 'External IP'],
        resources.map((r) => [
          r.id,
          r.name,
          colorStatus(r.status),
          r.zone,
          r.machineType,
          r.metadata?.externalIp || '--',
        ])
      );
    });

  const vm = program.command('vm').description('Manage VMs');

  vm.command('create')
    .description('Create a new VM')
    .requiredOption('--name <name>', 'VM name')
    .requiredOption('--connection <id>', 'Connection ID')
    .option('--zone <zone>', 'Zone / region', 'us-central1-a')
    .option('--type <type>', 'Machine / instance type', 'e2-micro')
    .option('--image <family>', 'Image family', 'ubuntu-2204-lts')
    .option('--disk <size>', 'Disk size in GB', '20')
    .action(async (opts) => {
      const spinner = ora(`Creating VM "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'vm',
          connectionId: opts.connection,
          name: opts.name,
          zone: opts.zone,
          machineType: opts.type,
          imageFamily: opts.image,
          imageProject: 'ubuntu-os-cloud',
          diskSizeGb: parseInt(opts.disk),
        });
        spinner.stop();
        printSuccess(`Created VM "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Status', result.status],
            ['Zone', result.zone],
            ['Type', result.machineType],
            ['External IP', result.metadata?.externalIp || 'pending'],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create VM');
      }
    });

  vm.command('start <id>')
    .description('Start a stopped VM')
    .action(async (id: string) => {
      const spinner = ora('Starting VM...').start();
      try {
        const api = new ApiClient();
        await api.patch('/resources/' + id, { action: 'start' });
        spinner.stop();
        printSuccess('VM started');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to start VM');
      }
    });

  vm.command('stop <id>')
    .description('Stop a running VM')
    .action(async (id: string) => {
      const spinner = ora('Stopping VM...').start();
      try {
        const api = new ApiClient();
        await api.patch('/resources/' + id, { action: 'stop' });
        spinner.stop();
        printSuccess('VM stopped');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to stop VM');
      }
    });

  vm.command('delete <id>')
    .description('Delete a VM')
    .action(async (id: string) => {
      const spinner = ora('Deleting VM...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('VM deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete VM');
      }
    });

  vm.command('info <id>')
    .description('Show VM details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Status', colorStatus(r.status)],
          ['Zone', r.zone],
          ['Type', r.machineType],
          ['External IP', r.metadata?.externalIp || '--'],
          ['Internal IP', r.metadata?.internalIp || '--'],
          ['Created', r.createdAt],
        ]
      );
    });
}
