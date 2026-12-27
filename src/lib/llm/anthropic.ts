import { feedback } from '../../shared/i18n';
import { streamSSE } from './stream';
import { addCitation, base64, groupedMessages, localTools, parts, thinkingSettings, toolCall } from './turn';
import type { Citation, StreamAdapter, StreamMessage } from './types';

interface Location {
  type: string;
  url?: string;
  title?: string;
  cited_text?: string;
}

interface Block {
  type: string;
  text?: string;
  thinking?: string;
  signature?: string;
  id?: string;
  name?: string;
  input?: unknown;
  citations?: Location[];
  content?: Location[] | { type: string };
}

interface Chunk {
  type: string;
  index?: number;
  message?: { usage?: { input_tokens?: number } };
  usage?: { output_tokens?: number };
  content_block?: Block;
  delta?: Block & { partial_json?: string; stop_reason?: string; citation?: Location };
}

function conversation(messages: StreamMessage[]) {
  return groupedMessages(messages).map(m => {
    if (m.role === 'assistant') return { role: m.role, content: m.rawProviderTurn ?? m.content };
    if (!m.results.length && typeof m.content === 'string') return { role: m.role, content: m.content };
    return { role: m.role, content: [
      ...m.results.map(r => ({ type: 'tool_result', tool_use_id: r.id, content: r.content, is_error: !!r.isError })),
      ...parts(m.content).map(p => p.type === 'text' ? p : {
        type: p.type, source: { type: 'base64', media_type: p.mimeType, data: base64(p) },
      }),
    ] };
  });
}

export const streamAnthropic: StreamAdapter = async function* (request) {
  const { profile, messages, signal, uiLanguage, maxOutputTokens, nativeSearch } = request;
  const thinking = thinkingSettings(request);
  const budget = thinking.enabled ? Math.max(1024, thinking.budget ?? 2048) : 0;
  const tools = [
    ...localTools(request).map(({ name, description, parameters }) => ({ name, description, input_schema: parameters })),
    ...(nativeSearch ? [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }] : []),
  ];
  const history = conversation(messages);
  const citations = new Map<string, Citation>();
  const turn: Block[] = [];
  let inputTokens = 0;
  let outputTokens = 0;
  for (let attempt = 0; attempt < 5 && !signal.aborted; attempt++) {
    const blocks: Block[] = [];
    const json = new Map<number, string>();
    let paused = false;
    const stream = streamSSE<Chunk>({
      url: `${profile.baseUrl.replace(/\/+$/, '').replace(/\/v1$/, '')}/v1/messages`,
      headers: {
        ...(profile.apiKey && { 'x-api-key': profile.apiKey }),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: {
        model: profile.model, stream: true, max_tokens: maxOutputTokens ?? budget + 4096,
        thinking: budget ? { type: 'enabled', budget_tokens: budget } : undefined,
        system: messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n'),
        messages: turn.length ? [...history, { role: 'assistant', content: turn }] : history,
        tools: tools.length ? tools : undefined,
      },
      signal, uiLanguage,
      hints: { 401: 'anthropicHint' },
      *decode(chunk, usage) {
        const { type, delta, content_block: start } = chunk;
        if (type === 'message_start' && chunk.message?.usage?.input_tokens != null) {
          usage.inputTokens = inputTokens + chunk.message.usage.input_tokens;
        }
        if (type === 'message_delta') {
          if (delta?.stop_reason) paused = delta.stop_reason === 'pause_turn';
          if (chunk.usage?.output_tokens != null) {
            usage.outputTokens = outputTokens + chunk.usage.output_tokens;
            if (usage.inputTokens != null) usage.totalTokens = usage.inputTokens + usage.outputTokens;
          }
        }
        if (type === 'message_stop') yield { type: 'done' };
        if (type === 'content_block_start' && start) {
          blocks[chunk.index ?? blocks.length] = start;
          if (start.type === 'thinking' && start.thinking) yield { type: 'thinking_delta', text: start.thinking };
          if (start.type === 'text' && start.text) yield { type: 'text_delta', text: start.text };
          if (start.type === 'server_tool_use' && start.name === 'web_search') yield { type: 'search_status', status: 'searching' };
          if (start.type === 'web_search_tool_result') {
            yield { type: 'search_status', status: Array.isArray(start.content) ? 'completed' : 'failed' };
          }
        }
        if (type !== 'content_block_delta' || !delta) return;
        const index = chunk.index ?? blocks.length - 1;
        const block = blocks[index];
        if (delta.type === 'thinking_delta' && delta.thinking) {
          if (block) block.thinking = (block.thinking ?? '') + delta.thinking;
          yield { type: 'thinking_delta', text: delta.thinking };
        } else if (delta.type === 'text_delta' && delta.text) {
          if (block) block.text = (block.text ?? '') + delta.text;
          yield { type: 'text_delta', text: delta.text };
        } else if (delta.type === 'signature_delta' && block) {
          block.signature = (block.signature ?? '') + (delta.signature ?? '');
        } else if (delta.type === 'input_json_delta') {
          json.set(index, (json.get(index) ?? '') + (delta.partial_json ?? ''));
        } else if (delta.type === 'citations_delta' && delta.citation && block) {
          (block.citations ??= []).push(delta.citation);
        }
      },
      finish() {
        for (const [index, value] of json) {
          const block = blocks[index];
          if (!block) throw new SyntaxError();
          block.input = JSON.parse(value || '{}');
        }
        for (const block of blocks.filter(Boolean)) {
          turn.push(block);
          if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
            for (const hit of block.content) addCitation(citations, hit.url, hit.title);
          }
          for (const c of block.citations ?? []) {
            if (c.type === 'web_search_result_location') addCitation(citations, c.url, c.title, c.cited_text);
          }
        }
        if (paused) return { paused };
        const calls = turn.filter(b => b.type === 'tool_use').map(b => toolCall(b.id, b.name, b.input ?? {}));
        return { calls, citations, rawProviderTurn: calls.length || tools.length ? turn : undefined };
      },
    });
    for await (const event of stream) {
      if (event.type === 'usage' && paused) {
        inputTokens = event.usage.inputTokens ?? inputTokens;
        outputTokens = event.usage.outputTokens ?? outputTokens;
        continue;
      }
      yield event;
      if (event.type === 'error') return;
    }
    if (!paused || signal.aborted) return;
  }
  if (!signal.aborted) yield { type: 'error', ...feedback(uiLanguage, { key: 'upstreamError' }) };
};
