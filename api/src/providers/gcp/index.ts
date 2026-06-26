import { registerProvider, registerActions } from '../index.js';

export function registerGcpProviders(): void {
  // Provider modules
  registerProvider('gcp', 'vm', () => import('./vm.js').then((m) => m.default));
  registerProvider('gcp', 'database', () => import('./database.js').then((m) => m.default));
  registerProvider('gcp', 'networking', () => import('./networking.js').then((m) => m.default));
  registerProvider('gcp', 'storage', () => import('./storage.js').then((m) => m.default));
  registerProvider('gcp', 'containers', () => import('./containers.js').then((m) => m.default));
  registerProvider('gcp', 'serverless', () => import('./serverless.js').then((m) => m.default));
  registerProvider('gcp', 'queues', () => import('./queues.js').then((m) => m.default));

  // Action modules (imperative operations)
  registerActions('gcp', 'vm', () => import('./actions.js').then((m) => m.default));
}
