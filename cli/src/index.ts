#!/usr/bin/env node

import { Command } from 'commander';
import { registerConfigCommands } from './commands/config.js';
import { registerConnectCommands } from './commands/connect.js';
import { registerResourcesCommands } from './commands/resources.js';
import { registerVmCommands } from './commands/vm.js';
import { registerDbCommands } from './commands/db.js';
import { registerNetworkCommands } from './commands/network.js';
import { registerStorageCommands } from './commands/storage.js';
import { registerContainerCommands } from './commands/container.js';
import { registerFnCommands } from './commands/fn.js';
import { registerQueueCommands } from './commands/queue.js';
import { registerCreditsCommands } from './commands/credits.js';
import { registerActivityCommands } from './commands/activity.js';

const program = new Command();

program
  .name('infraweav')
  .description('InfraWeave CLI - Manage cloud infrastructure')
  .version('0.1.0');

registerConfigCommands(program);
registerConnectCommands(program);
registerResourcesCommands(program);
registerVmCommands(program);
registerDbCommands(program);
registerNetworkCommands(program);
registerStorageCommands(program);
registerContainerCommands(program);
registerFnCommands(program);
registerQueueCommands(program);
registerCreditsCommands(program);
registerActivityCommands(program);

program.parse();
