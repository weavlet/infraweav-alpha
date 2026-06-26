import { GoogleAuth } from 'google-auth-library';

export interface ServiceAccountKey {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
}

export function validateServiceAccountKey(
  credentials: Record<string, unknown>
): ServiceAccountKey {
  const required = ['type', 'project_id', 'private_key', 'client_email'];
  for (const field of required) {
    if (!credentials[field]) {
      throw new Error(`Invalid service account key: missing "${field}"`);
    }
  }
  if (credentials.type !== 'service_account') {
    throw new Error('Invalid service account key: type must be "service_account"');
  }
  return credentials as unknown as ServiceAccountKey;
}

export function createGCPAuth(serviceAccountJson: string): GoogleAuth {
  const credentials = JSON.parse(serviceAccountJson);
  return new GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
}

export async function testGCPAuth(serviceAccountJson: string): Promise<void> {
  const auth = createGCPAuth(serviceAccountJson);
  const client = await auth.getClient();
  // Test by getting an access token
  await client.getAccessToken();
}
