const API_URL = process.env.INFRAWEAV_API_URL || 'http://localhost:4000';
const API_KEY = process.env.INFRAWEAV_API_KEY || '';

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Actor': 'mcp',
  };
  if (API_KEY) {
    headers['X-Api-Key'] = API_KEY;
  }

  const res = await fetch(`${API_URL}${path}`, {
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
