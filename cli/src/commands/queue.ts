import { Command } from 'commander';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printTable, printSuccess, printError, colorStatus } from '../lib/output.js';

export function registerQueueCommands(program: Command) {
  const queue = program.command('queue').description('Manage message queues');

  queue
    .command('create')
    .description('Create a new message queue')
    .requiredOption('--name <name>', 'Queue name')
    .requiredOption('--connection <id>', 'Connection ID')
    .option('--type <type>', 'Queue type (sqs, sns, pubsub)', 'sqs')
    .option('--fifo', 'Enable FIFO ordering')
    .action(async (opts) => {
      const spinner = ora(`Creating queue "${opts.name}"...`).start();
      try {
        const api = new ApiClient();
        const result = await api.post<any>('/resources', {
          category: 'queues',
          connectionId: opts.connection,
          name: opts.name,
          queueType: opts.type,
          ...(opts.fifo && { fifo: true }),
        });
        spinner.stop();
        printSuccess(`Created queue "${result.name}"`);
        printTable(
          ['Field', 'Value'],
          [
            ['ID', result.id],
            ['Name', result.name],
            ['Type', result.queueType || opts.type],
            ['FIFO', result.fifo ? 'Yes' : 'No'],
            ['Status', result.status],
            ['ARN / URL', result.metadata?.arn || result.metadata?.url || 'pending'],
          ]
        );
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to create queue');
      }
    });

  queue
    .command('list')
    .description('List message queues')
    .option('-c, --connection <id>', 'Filter by connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();
      const params = new URLSearchParams({ category: 'queues' });
      if (opts.connection) params.set('connectionId', opts.connection);
      const resources = await api.get<any[]>(`/resources?${params.toString()}`);

      if (resources.length === 0) {
        printError('No queues found.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Type', 'FIFO', 'Status'],
        resources.map((r) => [
          r.id,
          r.name,
          r.queueType || '--',
          r.fifo ? 'Yes' : 'No',
          colorStatus(r.status),
        ])
      );
    });

  queue
    .command('info <id>')
    .description('Show queue details')
    .action(async (id: string) => {
      const api = new ApiClient();
      const r = await api.get<any>('/resources/' + id);
      printTable(
        ['Field', 'Value'],
        [
          ['ID', r.id],
          ['Name', r.name],
          ['Type', r.queueType || '--'],
          ['FIFO', r.fifo ? 'Yes' : 'No'],
          ['Status', colorStatus(r.status)],
          ['ARN / URL', r.metadata?.arn || r.metadata?.url || '--'],
          ['Created', r.createdAt],
        ]
      );
    });

  queue
    .command('delete <id>')
    .description('Delete a queue')
    .action(async (id: string) => {
      const spinner = ora('Deleting queue...').start();
      try {
        const api = new ApiClient();
        await api.delete('/resources/' + id);
        spinner.stop();
        printSuccess('Queue deleted');
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to delete queue');
      }
    });
}
