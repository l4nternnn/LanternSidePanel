import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import type { SearchProviderConfig } from '../../shared/types';
import { webUrl } from '../../shared/url';
import { SearchError } from '../search/http';
import { canExtract, extractUrl } from '../search/extract';

const maxBytes = 2 * 1024 * 1024;

function publicHost(url: string) {
  if (!webUrl(url)) return false;
  // URL normalizes shorthand IPv4 and compressed IPv6 before classification.
  const host = new URL(url).hostname.replace(/\.+$/, '');
  if (host.startsWith('[')) return /^\[[23][0-9a-f]{3}:/.test(host);
  if (!host.includes('.') || /\.(localhost|local)$/.test(host)) return false;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) return true;
  const [a, b] = host.split('.').map(Number);
  return a !== 0 && a !== 10 && a !== 127 && a! < 224
    && !(a === 100 && b! >= 64 && b! <= 127)
    && !(a === 169 && b === 254) && !(a === 172 && b! >= 16 && b! <= 31)
    && !(a === 192 && b === 168);
}

async function readText(response: Response, signal: AbortSignal) {
  const mime = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase();
  if (!mime || !['text/html', 'text/plain', 'application/xhtml+xml'].includes(mime)
    || Number(response.headers.get('Content-Length')) > maxBytes) {
    await response.body?.cancel();
    throw new SearchError({ key: 'invalidPageResponse' });
  }
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let bytes = 0;
  let html = '';
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new SearchError({ key: 'invalidPageResponse' });
      }
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  if (mime === 'text/plain' || !html.trim()) return html.trim();
  const { document } = parseHTML(html);
  document.querySelectorAll('script,style,noscript,nav,footer,aside,template,[hidden]').forEach(node => node.remove());
  const fallback = (document.querySelector('article,main') ?? document.body)?.textContent?.trim() ?? '';
  return new Readability(document).parse()?.textContent?.trim() || fallback;
}

export async function fetchUrl(url: string, extractor: SearchProviderConfig | undefined, signal: AbortSignal) {
  const fallback = extractor && canExtract(extractor) ? extractor : undefined;
  let content = '';
  for (let redirects = 0; ; redirects++) {
    signal.throwIfAborted();
    if (!publicHost(url)) throw new SearchError({ key: 'invalidExtractUrl' });
    const response = await fetch(url, { credentials: 'omit', redirect: 'manual', signal }).catch(() => undefined);
    signal.throwIfAborted();
    if (response?.type === 'opaqueredirect' || (response && response.status >= 300 && response.status < 400)) {
      await response.body?.cancel();
      const location = response.headers.get('Location')?.trim();
      const next = location && URL.parse(location, url);
      if (!next || redirects >= 3) throw new SearchError({ key: 'invalidExtractUrl' });
      url = next.href;
      continue;
    }
    if (!response?.ok) {
      await response?.body?.cancel();
      if (!fallback) throw new SearchError({ key: 'accessFailed' });
    } else {
      content = await readText(response, signal);
    }
    break;
  }
  signal.throwIfAborted();
  if (fallback && content.replace(/\s/g, '').length < 200) {
    try {
      return (await extractUrl(fallback, url, signal)).content;
    } catch (error) {
      signal.throwIfAborted();
      if (!content) throw error;
    }
  }
  if (!content) throw new SearchError({ key: 'noContent' });
  return content;
}
