import { parseHTML } from 'linkedom';
import type { BuiltinSearch, SearchResultItem, UiLanguage } from '../../shared/types';
import { webUrl } from '../../shared/url';
import { SearchError, text } from './http';

const markers = /recaptcha|hcaptcha|cf-turnstile|challenges\.cloudflare\.com|anomaly\.js|bots use duckduckgo too|b_captcha|verify you are human|unusual traffic|captcha-form|one last step|please complete the following challenge/i;

function blocked(): never {
  throw new SearchError({ key: 'searchBlocked' });
}

function destination(href: string | null, endpoint: string) {
  if (!href) return;
  const url = URL.parse(href, endpoint);
  if (!url) return;
  if (url.hostname.endsWith('duckduckgo.com') && url.pathname.startsWith('/l/')) {
    return webUrl(url.searchParams.get('uddg') ?? '');
  }
  if (url.hostname === 'www.google.com' && url.pathname === '/url') {
    return webUrl(url.searchParams.get('q') ?? url.searchParams.get('url') ?? '');
  }
  if (/^(https?:)?\/\//i.test(href)) return webUrl(url.href);
}

export async function builtinSearch(type: BuiltinSearch, query: string, signal?: AbortSignal, uiLanguage: UiLanguage = 'zh-CN') {
  if (type === 'native') throw new SearchError({ key: 'nativeSearchNotice' });
  const q = encodeURIComponent(query);
  const endpoint = type === 'keyless-ddg' ? `https://html.duckduckgo.com/html/?q=${q}`
    : type === 'keyless-bing' ? `https://www.bing.com/search?q=${q}&setlang=${uiLanguage}`
    : `https://www.google.com/search?q=${q}&hl=${uiLanguage}`;
  const response = await fetch(endpoint, { method: 'GET', credentials: 'omit', signal });
  const target = URL.parse(response.url);
  if ([403, 429, 503].includes(response.status) || target?.hostname === 'consent.google.com'
    || /\/(sorry\/index|captcha|challenge)/i.test(target?.pathname ?? '')) blocked();
  const html = await response.text();
  if (markers.test(html)) blocked();
  const { document } = parseHTML(html);
  if (/captcha|just a moment/i.test(document.querySelector('title')?.textContent ?? '')) blocked();
  if (!response.ok) throw new SearchError({ key: 'searchResponseError', status: response.status });

  const results: SearchResultItem[] = [];
  const selector = type === 'keyless-ddg' ? 'a.result__a' : type === 'keyless-bing' ? '.b_algo h2 a' : 'a h3';
  for (const heading of document.querySelectorAll(selector)) {
    const link = heading.closest('a');
    const title = text(heading.textContent);
    const url = destination(link?.getAttribute('href') ?? null, endpoint);
    if (!title || !url || results.some(hit => hit.url === url)) continue;
    const row = heading.closest('.result, .results_links, .b_algo, .g, .MjjYud, .tF2Cxc') ?? link?.parentElement;
    const snippet = row?.querySelector('.result__snippet, .b_caption p, .VwiC3b, .IsZvec, .st, p');
    results.push({ title, url, snippet: text(snippet?.textContent) ?? '' });
  }
  if (response.status === 200 && !results.length && new TextEncoder().encode(html).length > 1024) blocked();
  return results;
}
