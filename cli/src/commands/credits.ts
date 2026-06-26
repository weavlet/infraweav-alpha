import { Command } from 'commander';
import { ApiClient } from '../lib/api.js';
import { printTable, printInfo, printError } from '../lib/output.js';

export function registerCreditsCommands(program: Command) {
  program
    .command('credits')
    .description('Show billing info for connections')
    .option('-c, --connection <id>', 'Specific connection ID')
    .action(async (opts: { connection?: string }) => {
      const api = new ApiClient();

      if (opts.connection) {
        const info = await api.get<any>(`/billing/${opts.connection}`);
        printTable(
          ['Field', 'Value'],
          [
            ['Billing Enabled', info.billingEnabled ? 'Yes' : 'No'],
            ['Billing Account', info.billingAccountName || '--'],
          ]
        );
        return;
      }

      const connections = await api.get<any[]>('/connections');
      if (connections.length === 0) {
        printError('No connections found.');
        return;
      }

      for (const conn of connections) {
        printInfo(`${conn.displayName} (${conn.projectId})`);
        try {
          const info = await api.get<any>(`/billing/${conn.id}`);
          printTable(
            ['Field', 'Value'],
            [
              ['Billing Enabled', info.billingEnabled ? 'Yes' : 'No'],
              ['Billing Account', info.billingAccountName || '--'],
            ]
          );
        } catch {
          printError('  Could not fetch billing info');
        }
        console.log();
      }
    });
}
