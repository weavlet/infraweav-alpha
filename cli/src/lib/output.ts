import chalk from 'chalk';

export function printTable(headers: string[], rows: string[][]) {
  const colWidths = headers.map((h, i) => {
    const maxRow = Math.max(...rows.map((r) => (r[i] || '').length));
    return Math.max(h.length, maxRow) + 2;
  });

  const headerLine = headers.map((h, i) => h.padEnd(colWidths[i])).join('');
  console.log(chalk.bold(headerLine));
  console.log(chalk.dim('─'.repeat(headerLine.length)));

  for (const row of rows) {
    const line = row.map((cell, i) => (cell || '').padEnd(colWidths[i])).join('');
    console.log(line);
  }
}

export function printSuccess(msg: string) {
  console.log(chalk.green('✓'), msg);
}

export function printError(msg: string) {
  console.log(chalk.red('✗'), msg);
}

export function printInfo(msg: string) {
  console.log(chalk.blue('ℹ'), msg);
}

export function colorStatus(status: string): string {
  if (!status) return '--';
  const s = status.toLowerCase();
  if (['running', 'active', 'ready', 'deployed', 'available'].includes(s)) {
    return chalk.green(status);
  }
  if (['provisioning', 'pending', 'creating', 'updating', 'deploying', 'starting', 'stopping'].includes(s)) {
    return chalk.yellow(status);
  }
  if (['error', 'failed', 'terminated', 'deleted'].includes(s)) {
    return chalk.red(status);
  }
  return status;
}
