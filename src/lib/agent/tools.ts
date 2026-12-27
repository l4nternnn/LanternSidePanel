import { formatNotice, translator, type Notice } from '../../shared/i18n';
import type { BuiltinSearch, PageTarget, PreviewResponse, SearchProviderConfig, SearchResultItem, ToolCall, UiLanguage } from '../../shared/types';
import type { ToolDefinition } from '../llm/types';
import { searchWeb, SearchError } from '../search';
import { activeTab, captureTab } from './capture';
import { fetchUrl } from './fetch';

export interface AgentTools {
  target?: PageTarget;
  readPage: (tabId: number, url: string, language: UiLanguage, signal: AbortSignal) => Promise<PreviewResponse>;
  search?: BuiltinSearch | SearchProviderConfig;
  extractor?: SearchProviderConfig;
}

function tool(name: string, description: string, field?: string): ToolDefinition {
  return { name, description, parameters: {
    type: 'object', properties: field ? { [field]: { type: 'string' } } : {},
    required: field ? [field] : [], additionalProperties: false,
  } };
}

export function definitions({ search }: AgentTools) {
  return [
    tool('read_current_page', 'Read the active page text or video subtitles.'),
    tool('capture_current_page', 'Capture the visible viewport for visual questions.'),
    tool('fetch_url', 'Read an HTTP or HTTPS article.', 'url'),
    ...(search && search !== 'native' ? [tool('web_search', 'Search the web and cite numbered results.', 'query')] : []),
  ];
}

interface Output {
  content: string;
  isError?: boolean;
  dataUrl?: string;
  thumbnail?: string;
  hits?: SearchResultItem[];
  notice?: Notice;
}

export async function execute(call: ToolCall, tools: AgentTools, signal: AbortSignal, language: UiLanguage): Promise<Output> {
  const tr = translator(language);
  const { target, search } = tools;
  const { query, url } = call.arguments;
  signal.throwIfAborted();
  try {
    switch (call.name) {
      case 'read_current_page': {
        const tab = target ?? await activeTab();
        const id = tab && ('tabId' in tab ? tab.tabId : tab.id);
        if (id == null || !tab?.url) throw new SearchError({ key: 'pageChanged' });
        signal.throwIfAborted();
        const result = await tools.readPage(id, tab.url, language, signal);
        if ('error' in result) return { content: result.error, isError: true };
        const { text, subtitleNoticeKey } = result.page;
        if (!text.trim()) throw new SearchError({ key: subtitleNoticeKey ?? 'emptyContent' });
        return { content: text };
      }
      case 'capture_current_page': {
        const image = await captureTab(target, language, signal);
        if ('error' in image) return { content: image.error, isError: true };
        return { content: tr('screenshotAttached'), ...image };
      }
      case 'fetch_url':
        return { content: await fetchUrl(typeof url === 'string' ? url : '', tools.extractor, signal) };
      case 'web_search': {
        if (!search || search === 'native' || typeof query !== 'string' || !query.trim()) break;
        const unique = new Map<string, SearchResultItem>();
        for (const hit of await searchWeb(search, query.trim(), signal, language)) {
          if (!unique.has(hit.url)) unique.set(hit.url, {
            ...hit, snippet: hit.snippet.slice(0, 600), content: (hit.content || hit.snippet).slice(0, 3000),
          });
          if (unique.size >= 8) break;
        }
        const hits = [...unique.values()];
        return { hits, content: hits.map(hit => hit.title).join(', ') };
      }
    }
    return { content: tr('invalidTool'), isError: true };
  } catch (error) {
    signal.throwIfAborted();
    const notice = error instanceof SearchError ? error.notice : { key: 'networkError' as const };
    return { content: formatNotice(language, notice), isError: true, notice };
  }
}
