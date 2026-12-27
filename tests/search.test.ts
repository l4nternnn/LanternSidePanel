import { expect, test, vi } from 'vitest';
import { extractUrl, searchWeb } from '../src/lib/search';
import { searchPresets } from '../src/lib/search/config';
import type { SearchProviderConfig } from '../src/shared/types';

const query = 'a & b';
const url = 'https://example.org/page';
const hit = { title: 'Page', url, snippet: 'Short' };
const bearer = ['Authorization', 'Bearer test-only'];

function provider(type: keyof typeof searchPresets): SearchProviderConfig {
  return { id: 'test', name: 'Test', type, baseUrl: searchPresets[type].baseUrl, apiKey: 'test-only' };
}

function respond(response: Response) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(response));
}

function checkRequest(endpoint: string, auth: readonly string[], body?: unknown) {
  const [target, init] = vi.mocked(fetch).mock.calls[0]!;
  expect(String(target)).toBe(endpoint);
  expect(init?.method).toBe(body ? 'POST' : 'GET');
  const headers = new Headers(init?.headers);
  expect(headers.get(auth[0]!)).toBe(auth[1]);
  if (body) {
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(init?.body))).toEqual(body);
  } else {
    expect(headers.get('Accept')).toBe('application/json');
    expect(init?.body).toBeUndefined();
  }
}

test.each([
  ['tavily', 'https://api.tavily.com/search', bearer,
    { query, search_depth: 'basic', topic: 'general', max_results: 5, include_answer: false, include_raw_content: false },
    { results: [null, { url: 'javascript:void(0)' }, { title: 'Page', url, content: 'Short', raw_content: 'Long', score: 0, published_date: 'today' }] },
    { content: 'Long', score: 0, publishedDate: 'today' }],
  ['deepseek', 'https://api.deepseek.com/v1/tools/search', bearer,
    { type: 'text', query, count: 10, need_content: false },
    { results: [{ ...hit, content: '', summary: 'Long', date: null, site_name: 'Site', rerank_score: 2 }] },
    { content: 'Long', siteName: 'Site', score: 2 }],
  ['metaso', 'https://metaso.cn/api/v1/search', bearer,
    { q: query, scope: 'webpage', includeSummary: true, includeRawContent: false, size: 10 },
    { data: { webpages: [{ ...hit, summary: 'Long', publishTime: 'today' }] } }, { content: 'Long', publishedDate: 'today' }],
  ['volcengine', 'https://open.feedcoopapi.com/search_api/web_search', bearer,
    { Query: query, SearchType: 'web', Count: 10, NeedSummary: true, TimeRange: 'OneYear' },
    { Result: { WebResults: [{ Title: 'Page', Url: url, Snippet: 'Short', Summary: 'Long', PublishTime: 'today', SiteName: 'Site' }] } },
    { content: 'Long', publishedDate: 'today', siteName: 'Site' }],
  ['zhipu', 'https://open.bigmodel.cn/api/paas/v4/web_search', bearer,
    { search_query: query, search_engine: 'search_std', search_intent: false, count: 10, search_recency_filter: 'noLimit', content_size: 'medium' },
    { search_result: [{ title: 'Page', link: url, content: 'Short', media: 'Site', publish_date: 'today' }] },
    { siteName: 'Site', publishedDate: 'today' }],
  ['bocha', 'https://api.bochaai.com/v1/web-search', bearer,
    { query, freshness: 'noLimit', summary: true, count: 10 },
    { code: 200, data: { webPages: { value: [{ name: 'Page', url, snippet: 'Short', summary: 'Long', datePublished: 'today' }] } } },
    { content: 'Long', publishedDate: 'today' }],
  ['exa', 'https://api.exa.ai/search', ['x-api-key', 'test-only'],
    { query, type: 'auto', numResults: 5, contents: { highlights: true } },
    { results: [{ title: 'Page', url, highlights: ['Short'], text: 'Long', publishedDate: 'today' }] },
    { content: 'Long', publishedDate: 'today' }],
  ['brave', 'https://api.search.brave.com/res/v1/web/search?q=a%20%26%20b&count=10', ['X-Subscription-Token', 'test-only'], undefined,
    { web: { results: [{ title: 'Page', url, description: 'Short', age: 'today' }] } }, { publishedDate: 'today' }],
  ['serper', 'https://google.serper.dev/search', ['X-API-KEY', 'test-only'],
    { q: query, num: 10, gl: 'cn', hl: 'zh-cn' },
    { organic: [{ title: 'Page', link: url, snippet: 'Short', date: 'today' }] }, { publishedDate: 'today' }],
  ['searxng', 'https://custom.test/base/search?format=json&q=a%20%26%20b', ['X-Token', 'test-only'], undefined,
    { results: [{ title: 'Page', url, content: 'Short', publishedDate: 'today' }] }, { publishedDate: 'today' }],
] as const)('%s search request and normalized hits', async (type, endpoint, auth, body, data, extra) => {
  respond(Response.json(data));
  const config = provider(type);
  if (type === 'searxng') Object.assign(config, { baseUrl: 'https://custom.test/base///', authHeader: 'X-Token' });
  expect(await searchWeb(config, query)).toEqual([{ ...hit, ...extra }]);
  checkRequest(endpoint, auth, body);
});

test('英文界面使用英文 Serper、Bing 和 Google 结果', async () => {
  respond(Response.json({ organic: [] }));
  await searchWeb(provider('serper'), query, undefined, 'en');
  checkRequest('https://google.serper.dev/search', ['X-API-KEY', 'test-only'], { q: query, num: 10, gl: 'us', hl: 'en' });
  for (const [engine, parameter] of [['keyless-bing', 'setlang'], ['keyless-google', 'hl']] as const) {
    respond(new Response('<html></html>'));
    await searchWeb(engine, query, undefined, 'en');
    expect(new URL(String(vi.mocked(fetch).mock.calls[0]![0])).searchParams.get(parameter)).toBe('en');
  }
});

test('Metaso and Zhipu accept alternate envelopes and custom search engine', async () => {
  respond(Response.json({ webpages: [{ title: 'Page', link: url, summary: 'Short' }] }));
  expect(await searchWeb(provider('metaso'), query)).toEqual([{ ...hit, content: 'Short' }]);
  respond(Response.json({ results: [{ title: 'Page', url, content: 'Short', publish_time: 'today' }] }));
  expect(await searchWeb({ ...provider('zhipu'), searchEngine: 'search_pro' }, query))
    .toEqual([{ ...hit, publishedDate: 'today' }]);
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0]![1]?.body)).search_engine).toBe('search_pro');
});

test.each([
  ['volcengine', { ResponseMetadata: { Error: { Message: 'test-only' } }, Result: { WebResults: [] } }],
  ['bocha', { code: 401, data: { webPages: { value: [] } } }],
  ['tavily', { results: 'not a list' }],
] as const)('%s rejects API errors even on HTTP 200', async (type, data) => {
  respond(Response.json(data));
  await expect(searchWeb(provider(type), query)).rejects.toMatchObject({ notice: { key: 'searchResponseError' } });
});

test('SearXNG without credentials explains JSON-disabled 403', async () => {
  respond(new Response(null, { status: 403 }));
  await expect(searchWeb({ ...provider('searxng'), apiKey: '' }, query)).rejects.toThrow(/JSON/);
  expect(new Headers(vi.mocked(fetch).mock.calls[0]![1]?.headers).has('Authorization')).toBe(false);
});

test.each([
  ['tavily', 'https://api.tavily.com/extract', bearer, { urls: [url], extract_depth: 'basic', format: 'markdown' },
    { results: [{ url, raw_content: 'Body' }] }, undefined],
  ['deepseek', 'https://api.deepseek.com/v1/tools/fetch', bearer, { url }, { title: 'Page', content: 'Body' }, 'Page'],
  ['metaso', 'https://metaso.cn/api/v1/reader', bearer, { url }, 'Body', undefined],
  ['metaso', 'https://metaso.cn/api/v1/reader', bearer, { url }, { data: { title: 'Page', markdown: 'Body' } }, 'Page'],
  ['exa', 'https://api.exa.ai/contents', ['x-api-key', 'test-only'], { urls: [url], text: true, highlights: true },
    { results: [{ url, title: 'Page', text: 'Body' }] }, 'Page'],
  ['serper', 'https://scrape.serper.dev', ['X-API-KEY', 'test-only'], { url, includeMarkdown: true },
    { metadata: { title: 'Page' }, text: 'Body' }, 'Page'],
  ['serper', 'https://scrape.serper.dev', ['X-API-KEY', 'test-only'], { url, includeMarkdown: true },
    { title: 'Page', markdown: 'Body', text: 'Plain' }, 'Page'],
] as const)('%s extracts single page content via %s', async (type, endpoint, auth, body, data, title) => {
  respond(typeof data === 'string' ? new Response(data) : Response.json(data));
  expect(await extractUrl(provider(type), url)).toEqual({ url, title, content: 'Body' });
  checkRequest(endpoint, auth, body);
});

test('extraction rejects bad URLs before fetch and fails on missing content', async () => {
  respond(Response.json({ results: [], failed_results: [{ url }] }));
  for (const address of ['https://user:pass@example.org', 'file:///tmp/page', url + 'a'.repeat(8192)]) {
    await expect(extractUrl(provider('deepseek'), address)).rejects.toThrow();
  }
  await expect(extractUrl({ ...provider('serper'), baseUrl: 'https://proxy.test' }, url)).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  await expect(extractUrl(provider('tavily'), url)).rejects.toThrow();
});

test.each([
  ['keyless-ddg', 'https://html.duckduckgo.com/html/?q=a%20%26%20b',
    `<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.org%2Fpage">Page</a>
      <a class="result__snippet"><b>Short</b></a></div>`],
  ['keyless-bing', 'https://www.bing.com/search?q=a%20%26%20b&setlang=zh-CN',
    `<li class="b_algo"><h2><a href="${url}">Page</a></h2><div class="b_caption"><p>Short</p></div></li>`],
  ['keyless-google', 'https://www.google.com/search?q=a%20%26%20b&hl=zh-CN',
    `<div class="g"><a href="/url?q=https%3A%2F%2Fexample.org%2Fpage"><h3>Page</h3></a><div class="VwiC3b">Short</div></div>`],
] as const)('%s parses public HTML in a worker without cookies', async (type, endpoint, html) => {
  vi.stubGlobal('DOMParser', undefined);
  respond(new Response(html));
  expect(await searchWeb(type, query)).toEqual([hit]);
  expect(fetch).toHaveBeenCalledWith(endpoint, expect.objectContaining({ method: 'GET', credentials: 'omit' }));
});

test.each([403, 429, 503, '/sorry/index', '/captcha', '/challenge', 'https://consent.google.com/',
  'reCAPTCHA', 'hcaptcha', 'cf-turnstile', 'challenges.cloudflare.com', 'anomaly.js', 'bots use duckduckgo too',
  'b_captcha', 'verify you are human', 'unusual traffic', '<title>Just a moment</title>', 'captcha-form',
  'one last step', 'please complete the following challenge', 'soft block',
])('keyless blocks %s without retries', async marker => {
  const redirect = typeof marker === 'string' && /^(\/|https:)/.test(marker);
  const html = marker === 'soft block' ? '文'.repeat(400) : redirect ? '' : String(marker);
  const response = new Response(html, { status: typeof marker === 'number' ? marker : 200 });
  if (redirect) Object.defineProperty(response, 'url', { value: new URL(marker, 'https://www.google.com').href });
  respond(response);
  await expect(searchWeb('keyless-google', query)).rejects.toThrow(/切换搜索引擎/);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('native search is a marker, never an external HTTP request', async () => {
  respond(new Response());
  await expect(searchWeb('native', query)).rejects.toMatchObject({ notice: { key: 'nativeSearchNotice' } });
  expect(fetch).not.toHaveBeenCalled();
});
