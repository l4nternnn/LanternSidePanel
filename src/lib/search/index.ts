import type { BuiltinSearch, SearchProviderConfig, SearchResultItem, UiLanguage } from '../../shared/types';
import { webUrl } from '../../shared/url';
import { json, object, request, SearchError, text } from './http';
import { builtinSearch } from './keyless';

export { extractUrl } from './extract';
export { SearchError } from './http';
export type { SearchResultItem, UrlExtractResult } from '../../shared/types';

function results(rows: unknown, map: (row: Record<string, unknown>) => Partial<SearchResultItem>): SearchResultItem[] {
  if (!Array.isArray(rows)) throw new SearchError({ key: 'searchResponseError' });
  return rows.flatMap(value => {
    const row = object(value);
    const fields = map(row);
    const url = webUrl(fields.url ?? text(row.url) ?? '');
    if (!url) return [];
    const score = fields.score ?? row.score;
    return [{
      ...fields, url, title: fields.title ?? text(row.title) ?? url,
      snippet: fields.snippet ?? text(row.snippet, fields.content) ?? '',
      score: typeof score === 'number' && Number.isFinite(score) ? score : undefined,
    }];
  });
}

function excerpts(values: unknown) {
  return Array.isArray(values) ? text(values.filter(v => typeof v === 'string').join(' ')) : undefined;
}

export async function searchWeb(config: SearchProviderConfig | BuiltinSearch, query: string, signal?: AbortSignal,
  uiLanguage: UiLanguage = 'zh-CN'): Promise<SearchResultItem[]> {
  if (typeof config === 'string') return builtinSearch(config, query, signal, uiLanguage);
  const send = async (path: string, body?: object) => json(await request(config, path, signal, body));
  const q = encodeURIComponent(query);
  switch (config.type) {
    case 'tavily': {
      const data = await send('/search', { query, search_depth: 'basic', topic: 'general', max_results: 5,
        include_answer: false, include_raw_content: false });
      return results(data.results, r => ({
        snippet: text(r.content), content: text(r.raw_content), publishedDate: text(r.published_date),
      }));
    }
    case 'deepseek': {
      const data = await send('/v1/tools/search', { type: 'text', query, count: 10, need_content: false });
      return results(data.results, r => ({
        content: text(r.content, r.summary), siteName: text(r.site_name), publishedDate: text(r.date),
        score: typeof r.rerank_score === 'number' ? r.rerank_score : undefined,
      }));
    }
    case 'metaso': {
      const data = await send('/api/v1/search', { q: query, scope: 'webpage', includeSummary: true, includeRawContent: false, size: 10 });
      return results(data.webpages ?? object(data.data).webpages, r => ({
        url: text(r.link, r.url), content: text(r.rawContent, r.summary), publishedDate: text(r.date, r.publishTime),
      }));
    }
    case 'volcengine': {
      const data = await send('/search_api/web_search', { Query: query, SearchType: 'web', Count: 10, NeedSummary: true, TimeRange: 'OneYear' });
      if (object(data.ResponseMetadata).Error) throw new SearchError({ key: 'searchResponseError' });
      return results(object(data.Result).WebResults, r => ({
        title: text(r.Title), url: text(r.Url), snippet: text(r.Snippet), content: text(r.Summary),
        publishedDate: text(r.PublishTime), siteName: text(r.SiteName),
      }));
    }
    case 'zhipu': {
      const data = await send('/api/paas/v4/web_search', { search_query: query, search_engine: config.searchEngine || 'search_std',
        search_intent: false, count: 10, search_recency_filter: 'noLimit', content_size: 'medium' });
      return results(data.search_result ?? data.results, r => ({
        url: text(r.link, r.url), snippet: text(r.content), publishedDate: text(r.publish_date, r.publish_time), siteName: text(r.media),
      }));
    }
    case 'bocha': {
      const data = await send('/v1/web-search', { query, freshness: 'noLimit', summary: true, count: 10 });
      if (data.code !== 200) throw new SearchError({ key: 'searchResponseError' });
      return results(object(object(data.data).webPages).value, r => ({
        title: text(r.name), content: text(r.summary), publishedDate: text(r.datePublished), siteName: text(r.siteName),
      }));
    }
    case 'exa': {
      const data = await send('/search', { query, type: 'auto', numResults: 5, contents: { highlights: true } });
      return results(data.results, r => ({
        snippet: excerpts(r.highlights), content: text(r.text, r.summary), publishedDate: text(r.publishedDate),
      }));
    }
    case 'brave': {
      const data = await send(`/res/v1/web/search?q=${q}&count=10`);
      return results(object(data.web).results, r => ({
        snippet: text(r.description), content: excerpts(r.extra_snippets), publishedDate: text(r.page_age, r.age),
      }));
    }
    case 'serper': {
      const data = await send('/search', { q: query, num: 10, gl: uiLanguage === 'en' ? 'us' : 'cn', hl: uiLanguage.toLowerCase() });
      return results(data.organic, r => ({ url: text(r.link), publishedDate: text(r.date) }));
    }
    case 'searxng': {
      const data = await send(`/search?format=json&q=${q}`);
      return results(data.results, r => ({ snippet: text(r.content), publishedDate: text(r.publishedDate), siteName: text(r.engine) }));
    }
    default: return builtinSearch(config.type, query, signal, uiLanguage);
  }
}
