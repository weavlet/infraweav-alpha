// ---------------------------------------------------------------------------
// Azure auth helpers
// ---------------------------------------------------------------------------

import type { AzureCredentials } from '../types.js';

/**
 * Validate that all required Azure credential fields are present.
 */
export function validateCredentials(credentialsJson: string): AzureCredentials {
  let creds: unknown;
  try {
    creds = JSON.parse(credentialsJson);
  } catch {
    throw new Error('Azure credentials must be valid JSON');
  }

  const obj = creds as Record<string, unknown>;

  const required = ['tenantId', 'clientId', 'clientSecret', 'subscriptionId'] as const;
  const missing = required.filter((k) => !obj[k] || typeof obj[k] !== 'string');

  if (missing.length > 0) {
    throw new Error(`Azure credentials missing required fields: ${missing.join(', ')}`);
  }

  return {
    tenantId: obj.tenantId as string,
    clientId: obj.clientId as string,
    clientSecret: obj.clientSecret as string,
    subscriptionId: obj.subscriptionId as string,
  };
}

/**
 * Test Azure credentials by acquiring an OAuth token via the service principal.
 * Uses the client credentials flow against the Azure AD token endpoint.
 */
export async function testCredentials(credentialsJson: string): Promise<{ valid: boolean; error?: string }> {
  const creds = validateCredentials(credentialsJson);

  const tokenUrl = `https://login.microsoftonline.com/${creds.tenantId}/oauth2/v2.0/token`;

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    scope: 'https://management.azure.com/.default',
  });

  try {
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return { valid: false, error: `Token acquisition failed (${response.status}): ${errBody}` };
    }

    const data = (await response.json()) as { access_token?: string };
    if (!data.access_token) {
      return { valid: false, error: 'Token response missing access_token' };
    }

    return { valid: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { valid: false, error: `Failed to reach Azure AD: ${message}` };
  }
}
