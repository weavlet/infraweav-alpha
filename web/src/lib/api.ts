import type {
  Connection,
  Resource,
  BillingInfo,
  ActivityLog,
  ApiKey,
  ApiKeyCreateResponse,
} from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown
  ) {
    super(`API error ${status}`);
  }
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data);
  }
  return res.json();
}

export const api = {
  connections: {
    list: () => apiFetch<Connection[]>('/connections'),
    get: (id: string) => apiFetch<Connection>(`/connections/${id}`),
    create: (data: { displayName: string; provider: string; credentials: Record<string, unknown>; providerConfig?: Record<string, unknown> }) =>
      apiFetch<Connection>('/connections', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: string) => apiFetch<void>(`/connections/${id}`, { method: 'DELETE' }),
  },
  resources: {
    list: (params?: { connectionId?: string; category?: string }) => {
      const sp = new URLSearchParams();
      if (params?.connectionId) sp.set('connectionId', params.connectionId);
      if (params?.category) sp.set('category', params.category);
      const qs = sp.toString();
      return apiFetch<Resource[]>(`/resources${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => apiFetch<Resource>(`/resources/${id}`),
    create: (data: Record<string, unknown>) =>
      apiFetch<Resource>('/resources', { method: 'POST', body: JSON.stringify(data) }),
    action: (id: string, action: string, scaleConfig?: Record<string, unknown>) =>
      apiFetch<Resource>(`/resources/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...(scaleConfig ? { scaleConfig } : {}) }),
      }),
    delete: (id: string) => apiFetch<void>(`/resources/${id}`, { method: 'DELETE' }),
    sync: () => apiFetch<{ synced: number }>('/resources/sync', { method: 'POST' }),
    refresh: (id: string) => apiFetch<{ success: boolean }>(`/resources/${id}/refresh`, { method: 'POST' }),
  },
  billing: {
    get: (connectionId: string) => apiFetch<BillingInfo>(`/billing/${connectionId}`),
  },
  activity: {
    list: (params?: { limit?: number; offset?: number; connectionId?: string }) => {
      const searchParams = new URLSearchParams();
      if (params?.limit) searchParams.set('limit', String(params.limit));
      if (params?.offset) searchParams.set('offset', String(params.offset));
      if (params?.connectionId) searchParams.set('connectionId', params.connectionId);
      const qs = searchParams.toString();
      return apiFetch<ActivityLog[]>(`/activity${qs ? `?${qs}` : ''}`);
    },
  },
  apiKeys: {
    list: () => apiFetch<ApiKey[]>('/api-keys'),
    create: (name: string) =>
      apiFetch<ApiKeyCreateResponse>('/api-keys', { method: 'POST', body: JSON.stringify({ name }) }),
    delete: (id: string) => apiFetch<void>(`/api-keys/${id}`, { method: 'DELETE' }),
  },
  deploy: {
    create: (data: {
      connectionId: string;
      appName: string;
      gitRepoUrl?: string;
      localPath?: string;
      branch?: string;
      port?: number;
      envVars?: Record<string, string>;
    }) => apiFetch<{ url: string; vmName: string; externalIp: string; status: string }>(
      '/deploy',
      { method: 'POST', body: JSON.stringify(data) }
    ),
  },
};
