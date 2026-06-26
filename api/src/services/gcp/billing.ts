import { CloudBillingClient } from '@google-cloud/billing';
import { createGCPAuth } from './auth.js';

export interface BillingInfo {
  billingEnabled: boolean | null;
  billingAccountName: string | null;
  billingAccountDisplayName: string | null;
  error: string | null;
}

export async function getBillingInfo(
  serviceAccountJson: string,
  projectId: string
): Promise<BillingInfo> {
  try {
    const auth = createGCPAuth(serviceAccountJson);
    const client = new CloudBillingClient({ auth });

    const [projectBilling] = await client.getProjectBillingInfo({
      name: `projects/${projectId}`,
    });

    return {
      billingEnabled: projectBilling.billingEnabled || false,
      billingAccountName: projectBilling.billingAccountName || null,
      billingAccountDisplayName: null,
      error: null,
    };
  } catch (error: any) {
    // Permission denied - billing might be enabled but SA can't read it
    if (
      error.code === 7 ||
      error.code === 403 ||
      error.message?.includes('permission') ||
      error.message?.includes('PERMISSION_DENIED')
    ) {
      return {
        billingEnabled: null,
        billingAccountName: null,
        billingAccountDisplayName: null,
        error: 'Permission denied. Grant "Billing Account Viewer" role to the service account on the billing account.',
      };
    }

    // API not enabled
    if (
      error.code === 403 &&
      error.message?.includes('Cloud Billing API has not been enabled')
    ) {
      return {
        billingEnabled: null,
        billingAccountName: null,
        billingAccountDisplayName: null,
        error: 'Cloud Billing API not enabled. Enable it at: https://console.cloud.google.com/apis/library/cloudbilling.googleapis.com',
      };
    }

    throw error;
  }
}
