import type { MessageKey } from '../../shared/i18n';
import { validateBaseUrl } from '../../shared/profiles';
import type { BuiltinSearch, PublicSearchProvider, SearchApi, SearchProviderConfig } from '../../shared/types';

export const builtinSearches = ['native', 'keyless-ddg', 'keyless-bing', 'keyless-google'] as const;

export function isBuiltin(id: string): id is BuiltinSearch {
  return builtinSearches.some(type => type === id);
}

export const searchPresets = {
  tavily: { baseUrl: 'https://api.tavily.com' },
  deepseek: { baseUrl: 'https://api.deepseek.com' },
  metaso: { baseUrl: 'https://metaso.cn' },
  volcengine: { baseUrl: 'https://open.feedcoopapi.com' },
  zhipu: { baseUrl: 'https://open.bigmodel.cn' },
  bocha: { baseUrl: 'https://api.bochaai.com' },
  exa: { baseUrl: 'https://api.exa.ai' },
  brave: { baseUrl: 'https://api.search.brave.com' },
  serper: { baseUrl: 'https://google.serper.dev' },
  searxng: { baseUrl: 'http://localhost:8080' },
} satisfies Record<SearchApi, { baseUrl: string }>;

export function publicSearchProvider({ apiKey, ...provider }: SearchProviderConfig): PublicSearchProvider {
  return { ...provider, hasApiKey: Boolean(apiKey) };
}

function normalize(value: string) {
  return value.trim().replace(/\/+$/, '');
}

export function sameSearchEndpoint(existing: PublicSearchProvider | SearchProviderConfig, input: SearchProviderConfig) {
  return existing.type === input.type && normalize(existing.baseUrl) === normalize(input.baseUrl);
}

export function resolveSearchProvider(input: SearchProviderConfig, existing?: SearchProviderConfig, allowMissingKey = false): SearchProviderConfig | MessageKey {
  const { type, id } = input;
  if (typeof id !== 'string' || isBuiltin(id) || !Object.hasOwn(searchPresets, type) || !input.name.trim()) return 'invalidSearchProvider';
  const baseUrl = normalize(input.baseUrl);
  if (!validateBaseUrl(baseUrl)) return 'invalidUrl';
  const key = input.apiKey.trim();
  if (!key && existing?.apiKey && !sameSearchEndpoint(existing, input)) return 'reenterKey';
  const apiKey = key || existing?.apiKey || '';
  if (/[^\x20-\x7e]/.test(apiKey) || (type !== 'searxng' && ((!apiKey && !allowMissingKey) || /\s/.test(apiKey)))) return 'invalidKey';
  const provider: SearchProviderConfig = { id, name: input.name.trim(), type, baseUrl, apiKey };
  if (type === 'zhipu') provider.searchEngine = input.searchEngine?.trim() || 'search_std';
  if (type === 'searxng') {
    provider.authHeader = input.authHeader?.trim() || 'Authorization';
    if (!/^[a-z0-9_-]+$/i.test(provider.authHeader)) return 'invalidAuthHeader';
  }
  return provider;
}
