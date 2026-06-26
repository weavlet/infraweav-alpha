// ---------------------------------------------------------------------------
// Azure provider registration
// ---------------------------------------------------------------------------

import { registerProvider, registerActions } from '../index.js';

export function registerAzureProviders(): void {
  // VM
  registerProvider('azure', 'vm', async () => {
    const mod = await import('./vm.js');
    return mod.default;
  });

  // Database
  registerProvider('azure', 'database', async () => {
    const mod = await import('./database.js');
    return mod.default;
  });

  // Networking
  registerProvider('azure', 'networking', async () => {
    const mod = await import('./networking.js');
    return mod.default;
  });

  // Storage
  registerProvider('azure', 'storage', async () => {
    const mod = await import('./storage.js');
    return mod.default;
  });

  // Containers (AKS)
  registerProvider('azure', 'containers', async () => {
    const mod = await import('./containers.js');
    return mod.default;
  });

  // Serverless (Functions)
  registerProvider('azure', 'serverless', async () => {
    const mod = await import('./serverless.js');
    return mod.default;
  });

  // Queues (Service Bus)
  registerProvider('azure', 'queues', async () => {
    const mod = await import('./queues.js');
    return mod.default;
  });

  // Actions — VM start/stop/restart/scale
  registerActions('azure', 'vm', async () => {
    const mod = await import('./actions.js');
    return mod.default;
  });
}
