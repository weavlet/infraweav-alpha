import { getConfig } from './config.js';

export class ApiClient {
  private baseUrl: string;
  private apiKey: string;

  constructor() {
    const config = getConfig();
    this.baseUrl = config.apiUrl;
    this.apiKey = config.apiKey;
  }

  async fetch<T>(path: string, options?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Actor': 'cli',
    };
    if (this.apiKey) {
      headers['X-Api-Key'] = this.apiKey;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      headers,
      ...options,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as Record<string, string>).error || `API error ${res.status}`;
      throw new Error(msg);
    }

    return res.json();
  }

  get<T>(path: string): Promise<T> {
    return this.fetch<T>(path);
  }

  post<T>(path: string, data: unknown): Promise<T> {
    return this.fetch<T>(path, { method: 'POST', body: JSON.stringify(data) });
  }

  patch<T>(path: string, data: unknown): Promise<T> {
    return this.fetch<T>(path, { method: 'PATCH', body: JSON.stringify(data) });
  }

  delete<T>(path: string): Promise<T> {
    return this.fetch<T>(path, { method: 'DELETE' });
  }
}
