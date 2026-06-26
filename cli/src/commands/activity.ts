import { Command } from 'commander';
import chalk from 'chalk';
import { ApiClient } from '../lib/api.js';

const statusIcon: Record<string, string> = {
  success: chalk.green('✓'),
  failed: chalk.red('✗'),
  in_progress: chalk.yellow('⟳'),
};

export function registerActivityCommands(program: Command) {
  program
    .command('activity')
    .description('Show recent activity')
    .option('-l, --limit <n>', 'Number of entries', '20')
    .action(async (opts: { limit: string }) => {
      const api = new ApiClient();
      const logs = await api.get<any[]>(`/activity?limit=${opts.limit}`);

      if (logs.length === 0) {
        console.log(chalk.dim('No activity yet.'));
        return;
      }

      for (const log of logs) {
        const icon = statusIcon[log.status] || '·';
        const actor = chalk.dim(`[${log.actor}]`);
        const time = chalk.dim(new Date(log.createdAt).toLocaleString());
        console.log(`${icon} ${log.message || log.action} ${actor} ${time}`);
      }
    });
}
