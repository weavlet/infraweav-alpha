// ---------------------------------------------------------------------------
// AWS provider registration — registers all AWS resource modules with the
// central provider registry via lazy dynamic imports.
// ---------------------------------------------------------------------------

import { registerProvider, registerActions } from '../index.js';

export function registerAwsProviders(): void {
  // --- Provider modules (Pulumi-based declarative resource creation) ---

  registerProvider('aws', 'vm', async () => {
    const mod = await import('./vm.js');
    return mod.default;
  });

  registerProvider('aws', 'database', async () => {
    const mod = await import('./database.js');
    return mod.default;
  });

  registerProvider('aws', 'networking', async () => {
    const mod = await import('./networking.js');
    return mod.default;
  });

  registerProvider('aws', 'storage', async () => {
    const mod = await import('./storage.js');
    return mod.default;
  });

  registerProvider('aws', 'containers', async () => {
    const mod = await import('./containers.js');
    return mod.default;
  });

  registerProvider('aws', 'serverless', async () => {
    const mod = await import('./serverless.js');
    return mod.default;
  });

  registerProvider('aws', 'queues', async () => {
    const mod = await import('./queues.js');
    return mod.default;
  });

  // --- Action modules (imperative start/stop/restart/scale) ---

  registerActions('aws', 'vm', async () => {
    const { vmActions } = await import('./actions.js');
    return vmActions;
  });

  registerActions('aws', 'database', async () => {
    const { databaseActions } = await import('./actions.js');
    return databaseActions;
  });
}
