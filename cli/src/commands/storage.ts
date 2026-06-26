import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerStorageCommands(program: Command) {
  const storage = program.command('storage').description('Manage storage buckets');

  storage
    .command('create')
    .description('Create a new storage bucket')
    .requiredOption('--name <name>', 'Bucket name')
    .requiredOption('--connection <id>', 'Connection ID')
    .option('--location <location>', 'Bucket location / region')
    .option('--class <class>', 'Storage class (standard, nearline, coldline, archive)')
    .option('--versioning', 'Enable object versioning')
    .action(async (opts) => {
      const spinner = ora(`Creating storage bucket "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'storage',
          connectionId: opts.connection,
          name: opts.name,
          ...(opts.location && { location: opts.location }),
          ...(opts.class && { storageClass: opts.class }),
          ...(opts.versioning && { versioning: true }),
        });
        spinner.stop();
        printSuccess(`Created storage bucket "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Status', result.status],
            ['Location', result.location || opts.location || '--'],
            ['Class', result.storageClass || opts.class || '--'],
            ['Versioning', result.versioning ? 'Enabled' : 'Disabled'],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create storage bucket');
      }
    });

  storage
    .command('list')
    .description('List storage buckets')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'storage' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No storage buckets found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Location', 'Class', 'Status'],
        resources.map((r) => [
          r.id,
          r.name,
          r.location || '--',
          r.storageClass || '--',
          colorStatus(r.status),
        ])
      );
    });

  storage
    .command('info <id>')
    .description('Show storage bucket details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Status', colorStatus(r.status)],
          ['Location', r.location || '--'],
          ['Class', r.storageClass || '--'],
          ['Versioning', r.versioning ? 'Enabled' : 'Disabled'],
          ['Created', r.createdAt],
        ]
      );
    });

  storage
    .command('delete <id>')
    .description('Delete a storage bucket')
    .action(async (id: string) => {
      const spinner = ora('Deleting storage bucket...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Storage bucket deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete storage bucket');
      }
    });
}
