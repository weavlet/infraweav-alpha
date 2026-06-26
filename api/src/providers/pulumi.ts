import {
  LocalWorkspace,
  type PulumiFn,
  type UpResult,
  type DestroyResult,
  type RefreshResult,
  type PreviewResult,
  type OutputMap,
  type LocalWorkspaceOptions,
  type InlineProgramArgs,
} from '@pulumi/pulumi/automation/index.js';
import { homedir } from 'os';
import { join } from 'path';
import { mkdirSync, existsSync } from 'fs';
import type { CloudProvider } from './types.js';

const PROJECT_NAME = 'infraweav';

function getStateDir(): string {
  const dir = process.env.INFRAWEAV_STATE_DIR || join(homedir(), '.infraweav', 'pulumi-state');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getBackendUrl(): string {
  return `file://${getStateDir()}`;
}

function stackNameFor(resourceId: string): string {
  return `infraweav-${resourceId}`;
}

function getPassphrase(): string {
  return process.env.PULUMI_CONFIG_PASSPHRASE || process.env.ENCRYPTION_KEY || 'infraweav-dev';
}

function workspaceOpts(): LocalWorkspaceOptions {
  return {
    projectSettings: {
      name: PROJECT_NAME,
      runtime: 'nodejs',
      backend: { url: getBackendUrl() },
    },
    envVars: {
      PULUMI_CONFIG_PASSPHRASE: getPassphrase(),
    },
  };
}

function inlineArgs(resourceId: string, program: PulumiFn): InlineProgramArgs {
  return {
    stackName: stackNameFor(resourceId),
    projectName: PROJECT_NAME,
    program,
  };
}

// ---------------------------------------------------------------------------
// Credential config keys per provider
// ---------------------------------------------------------------------------

interface ConfigValue {
  value: string;
  secret?: boolean;
}

export function buildProviderConfig(
  provider: CloudProvider,
  credentialsJson: string,
  region: string,
): Record<string, ConfigValue> {
  switch (provider) {
    case 'gcp': {
      const creds = JSON.parse(credentialsJson);
      return {
        'gcp:project': { value: creds.project_id },
        'gcp:credentials': { value: credentialsJson, secret: true },
        'gcp:region': { value: region },
      };
    }
    case 'aws': {
      const creds = JSON.parse(credentialsJson);
      const config: Record<string, ConfigValue> = {
        'aws:region': { value: creds.region || region },
        'aws:accessKey': { value: creds.accessKeyId, secret: true },
        'aws:secretKey': { value: creds.secretAccessKey, secret: true },
      };
      if (creds.sessionToken) {
        config['aws:token'] = { value: creds.sessionToken, secret: true };
      }
      return config;
    }
    case 'azure': {
      const creds = JSON.parse(credentialsJson);
      return {
        'azure-native:tenantId': { value: creds.tenantId },
        'azure-native:clientId': { value: creds.clientId, secret: true },
        'azure-native:clientSecret': { value: creds.clientSecret, secret: true },
        'azure-native:subscriptionId': { value: creds.subscriptionId },
        'azure-native:location': { value: region },
      };
    }
  }
}

async function setProviderConfig(
  stack: Awaited<ReturnType<typeof LocalWorkspace.createStack>>,
  provider: CloudProvider,
  credentialsJson: string,
  region: string,
): Promise<void> {
  const entries = buildProviderConfig(provider, credentialsJson, region);
  for (const [key, val] of Object.entries(entries)) {
    await stack.setConfig(key, val);
  }
}

// ---------------------------------------------------------------------------
// Stack operations
// ---------------------------------------------------------------------------

export async function createAndRunStack(
  resourceId: string,
  provider: CloudProvider,
  credentialsJson: string,
  region: string,
  program: PulumiFn,
): Promise<UpResult> {
  const stack = await LocalWorkspace.createStack(
    inlineArgs(resourceId, program),
    workspaceOpts(),
  );

  await setProviderConfig(stack, provider, credentialsJson, region);
  return stack.up({ onOutput: console.log });
}

export async function destroyStack(resourceId: string): Promise<DestroyResult> {
  const stack = await LocalWorkspace.selectStack(
    inlineArgs(resourceId, async () => {}),
    workspaceOpts(),
  );

  const result = await stack.destroy({ onOutput: console.log });
  await stack.workspace.removeStack(stackNameFor(resourceId));
  return result;
}

export async function refreshStack(
  resourceId: string,
  provider: CloudProvider,
  credentialsJson: string,
  region: string,
  program: PulumiFn,
): Promise<RefreshResult> {
  const stack = await LocalWorkspace.selectStack(
    inlineArgs(resourceId, program),
    workspaceOpts(),
  );

  await setProviderConfig(stack, provider, credentialsJson, region);
  return stack.refresh({ onOutput: console.log });
}

export async function previewStack(
  resourceId: string,
  provider: CloudProvider,
  credentialsJson: string,
  region: string,
  program: PulumiFn,
): Promise<PreviewResult> {
  const stack = await LocalWorkspace.createOrSelectStack(
    inlineArgs(resourceId, program),
    workspaceOpts(),
  );

  await setProviderConfig(stack, provider, credentialsJson, region);
  return stack.preview({ onOutput: console.log });
}

export async function getStackOutputs(resourceId: string): Promise<OutputMap> {
  const stack = await LocalWorkspace.selectStack(
    inlineArgs(resourceId, async () => {}),
    workspaceOpts(),
  );

  return stack.outputs();
}
