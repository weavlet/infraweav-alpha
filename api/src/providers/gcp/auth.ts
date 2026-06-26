import type { GcpCredentials } from '../types.js';

/**
 * Parse and validate GCP service account credentials JSON.
 */
export function parseGcpCredentials(credentialsJson: string): GcpCredentials {
  const creds = JSON.parse(credentialsJson);
  const required = ['type', 'project_id', 'private_key', 'client_email'];
  for (const field of required) {
    if (!creds[field]) {
      throw new Error(`Invalid GCP credentials: missing "${field}"`);
    }
  }
  if (creds.type !== 'service_account') {
    throw new Error('Invalid GCP credentials: type must be "service_account"');
  }
  return creds as GcpCredentials;
}

/**
 * Returns the args object for creating an explicit Pulumi GCP provider.
 * Used inside Pulumi programs to scope resources to a specific project/credentials.
 */
export function getGcpProviderArgs(credentialsJson: string, region?: string) {
  const creds = parseGcpCredentials(credentialsJson);
  return {
    project: creds.project_id,
    credentials: credentialsJson,
    ...(region ? { region } : {}),
  };
}
