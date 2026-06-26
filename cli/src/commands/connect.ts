import { Command } from 'commander';
import { readFileSync } from 'fs';
import ora from 'ora';
import { ApiClient } from '../lib/api.js';
import { printSuccess, printError, printTable } from '../lib/output.js';

export function registerConnectCommands(program: Command) {
  const connect = program.command('connect').description('Connect a cloud provider account');

  connect
    .command('gcp <path>')
    .description('Connect a GCP project using a service account key file')
    .option('-n, --name <name>', 'Display name for the connection')
    .action(async (path: string, opts: { name?: string }) => {
      const spinner = ora('Reading key file...').start();
      try {
        const raw = readFileSync(path, 'utf-8');
        const credentials = JSON.parse(raw);

        if (credentials.type !== 'service_account') {
          spinner.fail('Invalid key: must be a service account key');
          return;
        }

        const displayName = opts.name || credentials.project_id;
        spinner.text = `Connecting to GCP project ${credentials.project_id}...`;

        const api = new ApiClient();
        const result = await api.post<{ id: string; projectId: string }>('/connections', {
          displayName,
          provider: 'gcp',
          credentials,
        });

        spinner.stop();
        printSuccess(`Connected GCP project "${result.projectId}" (ID: ${result.id})`);
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to connect');
      }
    });

  connect
    .command('aws')
    .description('Connect an AWS account using access keys')
    .requiredOption('--access-key <key>', 'AWS access key ID')
    .requiredOption('--secret-key <key>', 'AWS secret access key')
    .requiredOption('--region <region>', 'AWS region (e.g. us-east-1)')
    .option('-n, --name <name>', 'Display name for the connection')
    .action(async (opts: { accessKey: string; secretKey: string; region: string; name?: string }) => {
      const spinner = ora('Connecting to AWS...').start();
      try {
        const displayName = opts.name || `aws-${opts.region}`;
        const api = new ApiClient();
        const result = await api.post<{ id: string; projectId: string }>('/connections', {
          displayName,
          provider: 'aws',
          credentials: {
            accessKeyId: opts.accessKey,
            secretAccessKey: opts.secretKey,
            region: opts.region,
          },
        });

        spinner.stop();
        printSuccess(`Connected AWS account (ID: ${result.id})`);
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to connect');
      }
    });

  connect
    .command('azure')
    .description('Connect an Azure subscription using service principal credentials')
    .requiredOption('--tenant-id <id>', 'Azure tenant ID')
    .requiredOption('--client-id <id>', 'Azure client (application) ID')
    .requiredOption('--client-secret <secret>', 'Azure client secret')
    .requiredOption('--subscription-id <id>', 'Azure subscription ID')
    .option('-n, --name <name>', 'Display name for the connection')
    .action(async (opts: { tenantId: string; clientId: string; clientSecret: string; subscriptionId: string; name?: string }) => {
      const spinner = ora('Connecting to Azure...').start();
      try {
        const displayName = opts.name || `azure-${opts.subscriptionId.slice(0, 8)}`;
        const api = new ApiClient();
        const result = await api.post<{ id: string; projectId: string }>('/connections', {
          displayName,
          provider: 'azure',
          credentials: {
            tenantId: opts.tenantId,
            clientId: opts.clientId,
            clientSecret: opts.clientSecret,
            subscriptionId: opts.subscriptionId,
          },
        });

        spinner.stop();
        printSuccess(`Connected Azure subscription (ID: ${result.id})`);
      } catch (err: any) {
        spinner.fail(err.message || 'Failed to connect');
      }
    });

  program
    .command('connections')
    .description('List all cloud connections')
    .action(async () => {
      const api = new ApiClient();
      const connections = await api.get<any[]>('/connections');

      if (connections.length === 0) {
        printError('No connections found. Use "infraweav connect gcp|aws|azure" to add one.');
        return;
      }

      printTable(
        ['ID', 'Name', 'Provider', 'Project', 'Status'],
        connections.map((c) => [c.id, c.displayName, c.provider, c.projectId, c.status])
      );
    });
}
