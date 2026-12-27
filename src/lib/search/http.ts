import { formatNotice, type Notice } from '../../shared/i18n';
import type { SearchProviderConfig } from '../../shared/types';

export class SearchError extends Error {
  constructor(readonly notice: Notice) {
    super(formatNotice(undefined, notice));
  }
}

export function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function text(...values: unknown[]) {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
}

export async function json(response: Response) {
  try {
    return object(await response.json());
  } catch (error) {
    if (error instanceof SyntaxError) throw new SearchError({ key: 'searchResponseError' });
    throw error;
  }
}

export async function request(config: SearchProviderConfig, path: string, signal?: AbortSignal, body?: object) {
  const { apiKey, type, baseUrl } = config;
  if (!apiKey && type !== 'searxng') throw new SearchError({ key: 'invalidKey' });
  const headers = new Headers({ Accept: 'application/json' });
  if (type === 'brave') headers.set('X-Subscription-Token', apiKey);
  else if (type === 'exa' || type === 'serper') headers.set('X-API-KEY', apiKey);
  else if (type === 'searxng') {
    if (apiKey) headers.set(config.authHeader || 'Authorization', apiKey);
  } else headers.set('Authorization', `Bearer ${apiKey}`);
  if (body) headers.set('Content-Type', 'application/json');
  const response = await fetch(baseUrl.trim().replace(/\/+$/, '') + path, {
    method: body ? 'POST' : 'GET', body: JSON.stringify(body), headers, signal,
    credentials: 'omit', redirect: 'error',
  });
  if (!response.ok) {
    const { status } = response;
    const key = type === 'searxng' && status === 403 ? 'searxngJsonDisabled'
      : status === 401 ? 'invalidCredential' : status === 429 ? 'rateLimited' : 'searchResponseError';
    throw new SearchError({ key, status });
  }
  return response;
}
