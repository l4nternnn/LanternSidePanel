import type { SearchProviderConfig, UrlExtractResult } from '../../shared/types';
import { searchPresets } from './config';
import { webUrl } from '../../shared/url';
import { json, object, request, SearchError, text } from './http';

export function canExtract(provider: SearchProviderConfig) {
  return !!provider.apiKey.trim() && (['tavily', 'deepseek', 'metaso', 'exa'].includes(provider.type)
    || (provider.type === 'serper' && provider.baseUrl.trim().replace(/\/+$/, '') === searchPresets.serper.baseUrl));
}

export async function extractUrl(config: SearchProviderConfig, url: string, signal?: AbortSignal): Promise<UrlExtractResult> {
  if (!webUrl(url) || (config.type === 'deepseek' && url.length > 8192)) throw new SearchError({ key: 'invalidExtractUrl' });
  const send = (path: string, body: object) => request(config, path, signal, body);
  function page(content: unknown, title?: unknown): UrlExtractResult {
    const body = text(content);
    if (!body) throw new SearchError({ key: 'noContent' });
    return { url, title: text(title), content: body };
  }
  switch (config.type) {
    case 'tavily':
    case 'exa': {
      const tavily = config.type === 'tavily';
      const data = await json(tavily
        ? await send('/extract', { urls: [url], extract_depth: 'basic', format: 'markdown' })
        : await send('/contents', { urls: [url], text: true, highlights: true }));
      const row = object(Array.isArray(data.results) && data.results[0]);
      return page(tavily ? row.raw_content : row.text, row.title);
    }
    case 'deepseek': {
      const data = await json(await send('/v1/tools/fetch', { url }));
      return page(data.content, data.title);
    }
    case 'metaso': {
      const response = await send('/api/v1/reader', { url });
      const mime = response.headers.get('Content-Type') ?? '';
      if (/^text\/(plain|markdown)/i.test(mime)) return page(await response.text());
      const data = await json(response);
      const row = object(data.data ?? data);
      return page(text(row.markdown, row.content, row.text, data.data), text(row.title, data.title));
    }
    case 'serper': {
      // Only the official search endpoint shares credentials with Serper's scrape host.
      if (!canExtract(config)) break;
      const data = await json(await request({ ...config, baseUrl: 'https://scrape.serper.dev' }, '', signal,
        { url, includeMarkdown: true }));
      return page(text(data.markdown, data.text), text(data.title, object(data.metadata).title));
    }
  }
  throw new SearchError({ key: 'extractUnsupported' });
}
