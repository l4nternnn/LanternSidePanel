import { feedback } from '../../shared/i18n';
import { streamSSE } from './stream';
import { addCitation, dataUrl, localTools, parts, thinkingSettings, toolCall } from './turn';
import type { Citation, StreamAdapter, StreamMessage } from './types';

interface Annotation {
  type: string;
  url?: string;
  title?: string;
}

interface Item {
  type: string;
  id?: string;
  call_id?: string;
  name?: string;
  arguments?: string;
  content?: { annotations?: Annotation[] }[];
}

interface Chunk {
  type: string;
  delta?: string;
  item?: Item;
  output_index?: number;
  item_id?: string;
  arguments?: string;
  annotation?: Annotation;
  response?: {
    output?: Item[];
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      output_tokens_details?: { reasoning_tokens?: number };
      total_tokens?: number;
    };
  };
}

function inputItems(m: StreamMessage): unknown[] {
  if (m.role === 'system') return [];
  if (m.role === 'tool') return [{ type: 'function_call_output', call_id: m.id, output: m.content }];
  if (m.role === 'assistant') {
    return Array.isArray(m.rawProviderTurn) ? m.rawProviderTurn : [{ type: 'message', role: m.role, content: m.content }];
  }
  return [{ type: 'message', role: m.role, content: parts(m.content).map(p => {
    if (p.type === 'text') return { type: 'input_text', text: p.text };
    if (p.type === 'document') return { type: 'input_file', filename: 'document.pdf', file_data: dataUrl(p) };
    return { type: 'input_image', image_url: dataUrl(p) };
  }) }];
}

export const streamOpenAIResponses: StreamAdapter = request => {
  const { profile, messages, nativeSearch, signal, uiLanguage, maxOutputTokens } = request;
  const host = URL.parse(profile.baseUrl)?.hostname ?? '';
  const ark = /^ark\.[\w-]+\.volces\.com$/.test(host);
  const { enabled, level } = thinkingSettings(request);
  const tools = [
    ...localTools(request).map(tool => ({ type: 'function', ...tool })),
    ...(nativeSearch ? [{ type: 'web_search' }] : []),
  ];
  let output: Item[] = [];
  const citations = new Map<string, Citation>();
  function annotate(annotation?: Annotation) {
    if (annotation?.type === 'url_citation') addCitation(citations, annotation.url, annotation.title);
  }

  return streamSSE<Chunk>({
    url: `${profile.baseUrl.replace(/\/+$/, '')}/responses`,
    headers: profile.apiKey ? { Authorization: `Bearer ${profile.apiKey}` } : {},
    body: {
      model: profile.model, stream: true, store: false, max_output_tokens: maxOutputTokens,
      instructions: messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n') || undefined,
      input: messages.flatMap(inputItems),
      tools: tools.length ? tools : undefined,
      include: host === 'api.openai.com' ? [
        'reasoning.encrypted_content', ...(nativeSearch ? ['web_search_call.action.sources'] : []),
      ] : undefined,
      thinking: ark ? { type: enabled ? 'enabled' : 'disabled' } : undefined,
      reasoning: enabled && (!ark || level) ? { effort: level, summary: ark ? undefined : 'auto' }
        : !ark && request.thinkingOverride === 'off' && host === 'api.openai.com' ? { effort: 'none' } : undefined,
    },
    signal, uiLanguage,
    *decode(chunk, tokens) {
      const { type, delta, item, response } = chunk;
      switch (type) {
        case 'response.output_text.delta':
        case 'response.text.delta':
          if (delta) yield { type: 'text_delta', text: delta };
          break;
        case 'response.reasoning_summary_text.delta':
        case 'response.reasoning_text.delta':
          if (delta) yield { type: 'thinking_delta', text: delta };
          break;
        case 'response.web_search_call.in_progress':
        case 'response.web_search_call.searching':
          yield { type: 'search_status', status: 'searching' };
          break;
        case 'response.web_search_call.completed':
          yield { type: 'search_status', status: 'completed' };
          break;
        case 'response.output_text.annotation.added':
          annotate(chunk.annotation);
          break;
        case 'response.output_item.added':
        case 'response.output_item.done': {
          if (!item) break;
          const index = chunk.output_index ?? output.findIndex(o => item.id && o?.id === item.id);
          output[index < 0 ? output.length : index] = item;
          break;
        }
        case 'response.function_call_arguments.delta':
        case 'response.function_call_arguments.done': {
          const call = chunk.output_index != null ? output[chunk.output_index] : output.find(o => o?.id === chunk.item_id);
          if (call?.type !== 'function_call') throw new SyntaxError();
          call.arguments = chunk.arguments ?? (call.arguments ?? '') + (delta ?? '');
          break;
        }
        case 'response.completed': {
          // Final items include encrypted reasoning and provider-specific fields absent from deltas.
          if (response?.output?.length) output = response.output;
          const usage = response?.usage;
          if (usage) {
            tokens.inputTokens = usage.input_tokens;
            tokens.outputTokens = usage.output_tokens;
            tokens.thinkingTokens = usage.output_tokens_details?.reasoning_tokens;
            tokens.totalTokens = usage.total_tokens;
          }
          yield { type: 'done' };
          break;
        }
        case 'response.incomplete':
        case 'response.failed':
          yield { type: 'error', ...feedback(uiLanguage, { key: 'upstreamError' }) };
      }
    },
    finish() {
      const turn = output.filter(Boolean);
      for (const item of turn) {
        if (item.type === 'message') for (const part of item.content ?? []) part.annotations?.forEach(annotate);
      }
      const calls = turn.filter(i => i.type === 'function_call').map(i => toolCall(i.call_id, i.name, i.arguments));
      return { calls, citations, rawProviderTurn: calls.length || tools.length ? turn : undefined };
    },
  });
};
