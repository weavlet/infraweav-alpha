import type { CloudProvider, ResourceCategory, ProviderModule, ActionModule } from './types.js';

// ---------------------------------------------------------------------------
// Provider registry — lazy-loaded to avoid pulling in all provider SDKs on startup
// ---------------------------------------------------------------------------

type RegistryKey = `${CloudProvider}:${ResourceCategory}`;

const providerModuleLoaders: Record<string, () => Promise<ProviderModule>> = {};
const actionModuleLoaders: Record<string, () => Promise<ActionModule>> = {};

// Cache loaded modules
const loadedProviders = new Map<string, ProviderModule>();
const loadedActions = new Map<string, ActionModule>();

function key(provider: CloudProvider, category: ResourceCategory): RegistryKey {
  return `${provider}:${category}`;
}

// ---------------------------------------------------------------------------
// Registration helpers (called by each provider's index.ts)
// ---------------------------------------------------------------------------

export function registerProvider(
  provider: CloudProvider,
  category: ResourceCategory,
  loader: () => Promise<ProviderModule>,
) {
  providerModuleLoaders[key(provider, category)] = loader;
}

export function registerActions(
  provider: CloudProvider,
  category: ResourceCategory,
  loader: () => Promise<ActionModule>,
) {
  actionModuleLoaders[key(provider, category)] = loader;
}

// ---------------------------------------------------------------------------
// Resolution — loads modules on first use
// ---------------------------------------------------------------------------

export async function resolveProvider(
  provider: CloudProvider,
  category: ResourceCategory,
): Promise<ProviderModule> {
  const k = key(provider, category);

  const cached = loadedProviders.get(k);
  if (cached) return cached;

  const loader = providerModuleLoaders[k];
  if (!loader) {
    throw new Error(`No provider module registered for ${k}`);
  }

  const mod = await loader();
  loadedProviders.set(k, mod);
  return mod;
}

export async function resolveActions(
  provider: CloudProvider,
  category: ResourceCategory,
): Promise<ActionModule | null> {
  const k = key(provider, category);

  const cached = loadedActions.get(k);
  if (cached) return cached;

  const loader = actionModuleLoaders[k];
  if (!loader) return null;

  const mod = await loader();
  loadedActions.set(k, mod);
  return mod;
}

export function isProviderRegistered(provider: CloudProvider, category: ResourceCategory): boolean {
  return key(provider, category) in providerModuleLoaders;
}

export function listRegistered(): RegistryKey[] {
  return Object.keys(providerModuleLoaders) as RegistryKey[];
}

// ---------------------------------------------------------------------------
// Load all provider registrations (dynamic imports)
// ---------------------------------------------------------------------------

export async function initProviders(): Promise<void> {
  // GCP
  const { registerGcpProviders } = await import('./gcp/index.js');
  registerGcpProviders();

  // AWS
  const { registerAwsProviders } = await import('./aws/index.js');
  registerAwsProviders();

  // Azure
  const { registerAzureProviders } = await import('./azure/index.js');
  registerAzureProviders();
}
