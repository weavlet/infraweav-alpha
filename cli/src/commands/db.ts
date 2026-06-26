import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerDbCommands(program: Command) {
  const db = program.command('db').description('Manage databases');

  db.command('create')
    .description('Create a new database instance')
    .requiredOption('--name <name>', 'Database name')
    .requiredOption('--connection <id>', 'Connection ID')
    .requiredOption('--engine <engine>', 'Database engine (postgres, mysql)')
    .option('--tier <tier>', 'Instance tier / class', 'db-f1-micro')
    .option('--storage-size <gb>', 'Storage size in GB', '10')
    .option('--version <version>', 'Engine version')
    .action(async (opts) => {
      const spinner = ora(`Creating database "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'database',
          connectionId: opts.connection,
          name: opts.name,
          engine: opts.engine,
          tier: opts.tier,
          storageSizeGb: parseInt(opts.storageSize),
          ...(opts.version && { engineVersion: opts.version }),
        });
        spinner.stop();
        printSuccess(`Created database "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Engine', result.engine || opts.engine],
            ['Status', result.status],
            ['Tier', result.tier || opts.tier],
            ['Storage', `${result.storageSizeGb || opts.storageSize} GB`],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create database');
      }
    });

  db.command('list')
    .description('List databases')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'database' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No databases found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Engine', 'Status', 'Tier'],
        resources.map((r) => [
          r.id,
          r.name,
          r.engine || '--',
          colorStatus(r.status),
          r.tier || '--',
        ])
      );
    });

  db.command('info <id>')
    .description('Show database details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Engine', r.engine || '--'],
          ['Status', colorStatus(r.status)],
          ['Tier', r.tier || '--'],
          ['Storage', r.storageSizeGb ? `${r.storageSizeGb} GB` : '--'],
          ['Version', r.engineVersion || '--'],
          ['Host', r.metadata?.host || '--'],
          ['Port', r.metadata?.port || '--'],
          ['Created', r.createdAt],
        ]
      );
    });

  db.command('delete <id>')
    .description('Delete a database')
    .action(async (id: string) => {
      const spinner = ora('Deleting database...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Database deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete database');
      }
    });
}
