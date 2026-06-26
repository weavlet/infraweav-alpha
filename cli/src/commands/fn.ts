import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerFnCommands(program: Command) {
  const fn = program.command('fn').description('Manage serverless functions');

  fn.command('deploy')
    .description('Deploy a serverless function')
    .requiredOption('--name <name>', 'Function name')
    .requiredOption('--connection <id>', 'Connection ID')
    .requiredOption('--runtime <runtime>', 'Runtime (e.g. nodejs20, python312, go122)')
    .requiredOption('--entry-point <entryPoint>', 'Entry point function name')
    .option('--trigger <trigger>', 'Trigger type (http, pubsub, storage)', 'http')
    .action(async (opts) => {
      const spinner = ora(`Deploying function "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'serverless',
          connectionId: opts.connection,
          name: opts.name,
          runtime: opts.runtime,
          entryPoint: opts.entryPoint,
          trigger: opts.trigger,
        });
        spinner.stop();
        printSuccess(`Deployed function "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Runtime', result.runtime || opts.runtime],
            ['Entry Point', result.entryPoint || opts.entryPoint],
            ['Trigger', result.trigger || opts.trigger],
            ['Status', result.status],
            ['URL', result.metadata?.url || 'pending'],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to deploy function');
      }
    });

  fn.command('list')
    .description('List serverless functions')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'serverless' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No functions found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Runtime', 'Trigger', 'Status'],
        resources.map((r) => [
          r.id,
          r.name,
          r.runtime || '--',
          r.trigger || '--',
          colorStatus(r.status),
        ])
      );
    });

  fn.command('info <id>')
    .description('Show function details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Runtime', r.runtime || '--'],
          ['Entry Point', r.entryPoint || '--'],
          ['Trigger', r.trigger || '--'],
          ['Status', colorStatus(r.status)],
          ['URL', r.metadata?.url || '--'],
          ['Created', r.createdAt],
        ]
      );
    });

  fn.command('delete <id>')
    .description('Delete a function')
    .action(async (id: string) => {
      const spinner = ora('Deleting function...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Function deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete function');
      }
    });
}
