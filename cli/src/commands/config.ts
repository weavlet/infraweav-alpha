import { Command } from 'commander';
import { getConfig, setConfig } from '../lib/config.js';
import { printSuccess, printInfo } from '../lib/output.js';

export function registerConfigCommands(program: Command) {
  const config = program.command('config').description('Manage CLI configuration');

  config
    .command('set-url <url>')
    .description('Set the InfraWeave API URL')
    .action((url: string) => {
      setConfig({ apiUrl: url });
      printSuccess(`API URL set to ${url}`);
    });

  config
    .command('set-key <key>')
    .description('Set the API key for authentication')
    .action((key: string) => {
      setConfig({ apiKey: key });
      printSuccess('API key saved');
    });

  config
    .command('show')
    .description('Show current configuration')
    .action(() => {
      const cfg = getConfig();
      printInfo(`API URL: ${cfg.apiUrl}`);
      printInfo(`API Key: ${cfg.apiKey ? cfg.apiKey.slice(0, 8) + '...' : '(not set)'}`);
    });
}
