import { streamSSE } from './stream';
import { dataUrl, localTools, thinkingSettings, toolCall } from './turn';
import { feedback } from '../../shared/i18n';
import type { StreamAdapter } from './types';

interface Chunk {
  choices?: { delta?: {
    content?: string;
    reasoning_content?: string;
    reasoning?: string;
    reasoning_details?: { text?: string }[];
    tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
  } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    completion_tokens_details?: { reasoning_tokens?: number };
    total_tokens?: number;
  };
}

export const streamOpenAI: StreamAdapter = async function* (request) {
  const { profile, messages, signal, uiLanguage, maxOutputTokens } = request;
  if (signal.aborted) return;
  if (messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type === 'document'))) {
    yield { type: 'error', ...feedback(uiLanguage, { key: 'unsupportedDocument' }) };
    return;
  }
  if (request.nativeSearch) yield { type: 'search_status', status: 'unavailable' };
  const tools = localTools(request);
  const { enabled, level } = thinkingSettings(request);
  const pending = new Map<number, { id: string; name: string; args: string }>();
  let content = '';
  let reasoning = '';
  yield* streamSSE<Chunk>({
    url: `${profile.baseUrl.replace(/\/+$/, '')}/chat/completions`,
    headers: profile.apiKey ? { Authorization: `Bearer ${profile.apiKey}` } : {},
    body: {
      model: profile.model, stream: true, max_tokens: maxOutputTokens,
      messages: messages.map(m => {
        if (m.role === 'tool') return { role: 'tool', tool_call_id: m.id, content: m.content };
        if (m.role === 'assistant' && m.rawProviderTurn) return m.rawProviderTurn;
        if (typeof m.content === 'string') return { role: m.role, content: m.content };
        return { role: m.role, content: m.content.map(p => p.type === 'text' ? p
          : { type: 'image_url', image_url: { url: dataUrl(p) } }) };
      }),
      tools: tools.length ? tools.map(tool => ({ type: 'function', function: tool })) : undefined,
      reasoning_effort: enabled ? level ?? 'medium' : undefined,
      stream_options: profile.includeUsage === false ? undefined : { include_usage: true },
      temperature: profile.omitSamplingParams === false ? 0.3 : undefined,
    },
    hints: profile.includeUsage === false ? undefined : { 400: 'usageHint' },
    signal, uiLanguage,
    *decode({ choices, usage }, tokens) {
      const delta = choices?.[0]?.delta;
      const details = delta?.reasoning_details;
      const thinking = delta?.reasoning_content || delta?.reasoning ||
        (Array.isArray(details) && details.map(item => item?.text).join(''));
      if (delta?.reasoning_content) reasoning += delta.reasoning_content;
      if (typeof thinking === 'string' && thinking) yield { type: 'thinking_delta', text: thinking };
      if (typeof delta?.content === 'string' && delta.content) {
        content += delta.content;
        yield { type: 'text_delta', text: delta.content };
      }
      for (const part of delta?.tool_calls ?? []) {
        const call = pending.get(part.index) ?? { id: '', name: '', args: '' };
        if (part.id) call.id = part.id;
        call.name += part.function?.name ?? '';
        call.args += part.function?.arguments ?? '';
        pending.set(part.index, call);
      }
      if (usage) {
        tokens.inputTokens = usage.prompt_tokens;
        tokens.outputTokens = usage.completion_tokens;
        tokens.thinkingTokens = usage.completion_tokens_details?.reasoning_tokens;
        tokens.totalTokens = usage.total_tokens;
      }
    },
    finish() {
      if (!pending.size && !tools.length) return {};
      const calls = [...pending.entries()].sort(([a], [b]) => a - b).map(([, value]) => value);
      return {
        calls: calls.map(c => toolCall(c.id, c.name, c.args)),
        rawProviderTurn: {
          role: 'assistant', content: content || null, reasoning_content: reasoning || undefined,
          tool_calls: calls.length ? calls.map(({ id, name, args }) =>
            ({ id, type: 'function', function: { name, arguments: args || '{}' } })) : undefined,
        },
      };
    },
  });
};
