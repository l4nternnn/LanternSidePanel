import { feedback, translator } from '../../shared/i18n';
import { toolArgument } from '../../shared/labels';
import type { Citation, PanelEvent, TokenUsage, ToolCall, ToolCallTrace, UiLanguage } from '../../shared/types';
import { accumulate, inputBudget, streamLLM } from '../llm';
import type { ContentPart, StreamRequest } from '../llm/types';
import { definitions, execute, type AgentTools } from './tools';

const maxToolSteps = 5;

function searchOutput(results: { content?: string }[], limit: number) {
  if (limit < 2) return '';
  const rows: string[] = [];
  let remaining = limit - 2;
  for (const result of results) {
    if (rows.length) remaining--;
    let row = JSON.stringify(result);
    if (row.length > remaining) {
      const room = remaining - JSON.stringify({ ...result, content: '' }).length;
      if (room <= 0) break;
      row = JSON.stringify({ ...result, content: result.content?.slice(0, room) });
      if (row.length > remaining) break;
    }
    rows.push(row);
    remaining -= row.length;
  }
  return `[${rows.join(',')}]`;
}

// Browser APIs such as executeScript cannot be cancelled. Stop waiting for them on disconnect.
async function runTool(call: ToolCall, tools: AgentTools, signal: AbortSignal, language: UiLanguage) {
  const stopped = Promise.withResolvers<void>();
  const stop = () => stopped.resolve();
  signal.addEventListener('abort', stop, { once: true });
  try {
    return await Promise.race([stopped.promise, execute(call, tools, signal, language)]);
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

export async function* agentLoop(request: StreamRequest, tools: AgentTools, question: string): AsyncGenerator<PanelEvent> {
  const { signal, messages, uiLanguage = 'zh-CN' } = request;
  const citations = new Map<string, Citation>();
  const usage: TokenUsage = {};
  const registered = definitions(tools);
  let remaining = inputBudget(request.profile.maxContextChars);
  for (const { content } of messages) {
    remaining -= typeof content === 'string' ? content.length
      : content.reduce((sum, part) => sum + (part.type === 'text' ? part.text.length : 0), 0);
  }
  let degraded = false;
  function sources(items: Citation[]): PanelEvent {
    for (const item of items) citations.set(item.url, item);
    return { type: 'citations', citations: [...citations.values()] };
  }

  for (let step = 0; step <= maxToolSteps && !signal.aborted; step++) {
    const final = step === maxToolSteps;
    const allowTools = !degraded && !final;
    const calls: ToolCall[] = [];
    let rawProviderTurn: unknown;
    let content = '';
    for await (const event of streamLLM({ ...request, uiLanguage, tools: allowTools ? registered : undefined,
      nativeSearch: allowTools && tools.search === 'native' })) {
      if (signal.aborted) return;
      switch (event.type) {
        case 'provider_turn': rawProviderTurn = event.rawProviderTurn; break;
        case 'tool_call':
          if (!allowTools) {
            yield { type: 'error', ...feedback(uiLanguage, { key: final ? 'agentLimit' : 'invalidTool' }) };
            return;
          }
          calls.push(event.call);
          break;
        case 'citations': yield sources(event.citations); break;
        case 'search_status':
          if (event.status === 'unavailable' && !step) {
            yield { type: 'warning', ...feedback(uiLanguage, { key: 'nativeUnavailable' }) };
          }
          yield event;
          break;
        case 'usage':
          accumulate(usage, event.usage);
          yield { type: 'usage', usage: { ...usage } };
          break;
        case 'done':
          if (!calls.length) { yield event; return; }
          break;
        case 'error': {
          if (degraded || step || event.notice?.key !== 'toolsUnsupported') { yield event; return; }
          degraded = true;
          const search = tools.search;
          const preSearch = question && search && search !== 'native'
            && (typeof search === 'string' || search.apiKey || search.type === 'searxng');
          yield { type: 'warning', ...feedback(uiLanguage, { key: preSearch ? 'preSearch' : 'retryWithoutTools' }) };
          if (preSearch) calls.push({ id: crypto.randomUUID(), name: 'web_search', arguments: { query: question } });
          break;
        }
        default:
          if (event.type === 'text_delta') content += event.text;
          yield event;
      }
    }
    if (signal.aborted) return;
    if (!degraded) messages.push({ role: 'assistant', content, rawProviderTurn });
    remaining = Math.max(0, remaining - content.length);
    const images: ContentPart[] = [];
    for (const call of calls) {
      if (signal.aborted) return;
      yield { type: 'tool_call_start', call };
      if (signal.aborted) return;
      const start = performance.now();
      const output = await runTool(call, tools, signal, uiLanguage);
      if (!output || signal.aborted) return;
      const { id, name } = call;
      const trace: ToolCallTrace = {
        id, name, status: output.isError ? 'error' : 'success', durationMs: Math.round(performance.now() - start),
        argumentsSummary: toolArgument(call), resultSummary: output.content.slice(0, 240),
        ...(output.thumbnail && { thumbnail: output.thumbnail }),
      };
      const result = { id, name, content: trace.resultSummary, isError: output.isError };
      yield { type: 'tool_call_result', result, trace };
      if (signal.aborted) return;
      if (output.notice && (degraded || output.notice.key === 'searchBlocked')) {
        yield { type: 'error', ...feedback(uiLanguage, output.notice) };
        return;
      }
      if (output.hits?.length) {
        yield sources(output.hits.map(({ title, url, snippet, siteName }) => ({ title, url, snippet, siteName })));
      }
      const urls = [...citations.keys()];
      const results = output.hits?.map(({ title, url, siteName, content, publishedDate }) =>
        ({ number: urls.indexOf(url) + 1, title, url, siteName, content, publishedDate }));
      if (degraded) {
        const numbered = results?.map(hit =>
          `[${hit.number}] ${hit.title} ${hit.url}${hit.publishedDate ? ` (${hit.publishedDate})` : ''}\n${hit.content}`).join('\n');
        const prompt = messages.at(-1);
        if (remaining && numbered && prompt?.role === 'user') {
          const text = `\n\n${translator(uiLanguage)('searchContext')}\n${numbered}`.slice(0, remaining);
          remaining -= text.length;
          if (typeof prompt.content === 'string') prompt.content += text;
          else prompt.content.push({ type: 'text', text });
        }
        continue;
      }
      const text = results ? searchOutput(results, remaining) : output.content.slice(0, remaining);
      remaining -= text.length;
      messages.push({ role: 'tool', ...result, content: text });
      if (output.dataUrl) images.push({ type: 'image', mimeType: 'image/jpeg', dataUrl: output.dataUrl });
    }
    // All function results must stay adjacent, including when multiple calls return images.
    if (images.length) messages.push({ role: 'user', content: images });
  }
}
