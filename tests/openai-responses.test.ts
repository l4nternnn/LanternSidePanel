import { expect, test, vi } from 'vitest';
import { streamLLM } from '../src/lib/llm';
import type { StreamRequest } from '../src/lib/llm/types';

const request: StreamRequest = {
  profile: { id: 'o', name: 'Responses', protocol: 'openai-responses', apiKey: 'test-only',
    baseUrl: 'https://api.openai.com/v1/', model: 'gpt-5.4', maxContextChars: 64000 },
  messages: [{ role: 'system', content: 'prompt' }, { role: 'user', content: 'question' }],
  signal: new AbortController().signal,
};

function sse(...chunks: object[]) {
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join(''));
}

test('Responses 无状态续传保留加密推理和完整函数调用，合并引用与用量', async () => {
  const reasoning = { type: 'reasoning', id: 'r', encrypted_content: 'opaque', summary: [] };
  const call = { type: 'function_call', id: 'fc', call_id: 'c', name: 'read', arguments: '{"n":1}' };
  const annotation = { type: 'url_citation', title: 'News', url: 'https://news.example/' };
  const output = [reasoning, { type: 'message', role: 'assistant', content: [
    { type: 'output_text', text: 'news', annotations: [annotation, { ...annotation, url: 'https://other.example/' }] },
  ] }, call];
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(sse(
    { type: 'response.reasoning_summary_text.delta', delta: 'plan' },
    { type: 'response.web_search_call.searching' },
    { type: 'response.output_text.delta', delta: 'news' },
    { type: 'response.output_text.annotation.added', annotation },
    { type: 'response.output_text.annotation.added', annotation: { ...annotation, url: 'https://user:pass@news.example/' } },
    { type: 'response.output_item.done', item: call, output_index: 2 },
    { type: 'response.completed', response: { output, usage: {
      input_tokens: 6, output_tokens: 4, output_tokens_details: { reasoning_tokens: 2 }, total_tokens: 10,
    } } },
  )).mockResolvedValueOnce(sse({ type: 'response.output_text.delta', delta: 'OK' }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(streamLLM({ ...request, nativeSearch: true, thinkingOverride: 'medium',
    tools: [{ name: 'read', description: 'Read', parameters: { type: 'object' } }] }));
  expect(events).toContainEqual({ type: 'thinking_delta', text: 'plan' });
  expect(events).toContainEqual({ type: 'text_delta', text: 'news' });
  expect(events).toContainEqual({ type: 'search_status', status: 'searching' });
  expect(events.filter(e => e.type === 'tool_call')).toEqual([
    { type: 'tool_call', call: { id: 'c', name: 'read', arguments: { n: 1 } } },
  ]);
  expect(events).toContainEqual({ type: 'citations', citations: [
    { title: 'News', url: annotation.url }, { title: 'News', url: 'https://other.example/' },
  ] });
  expect(events.slice(-2)).toEqual([
    { type: 'usage', usage: { inputTokens: 6, outputTokens: 4, thinkingTokens: 2, totalTokens: 10 } }, { type: 'done' },
  ]);
  const rawProviderTurn = events.find(e => e.type === 'provider_turn')!.rawProviderTurn;
  await Array.fromAsync(streamLLM({ ...request, messages: [
    ...request.messages, { role: 'assistant', content: 'news', rawProviderTurn },
    { role: 'tool', id: 'c', name: 'read', content: 'result' },
  ] }));
  expect(http.mock.calls[0]![0]).toBe('https://api.openai.com/v1/responses');
  const [first, next] = http.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(first).toMatchObject({ instructions: 'prompt', stream: true, store: false,
    include: ['reasoning.encrypted_content', 'web_search_call.action.sources'],
    reasoning: { effort: 'medium', summary: 'auto' }, tools: expect.arrayContaining([{ type: 'web_search' }]) });
  expect(next.input.slice(1)).toEqual([...output, { type: 'function_call_output', call_id: 'c', output: 'result' }]);
  expect(next.include).toEqual(['reasoning.encrypted_content']);
});

test('方舟开启思考但未指定等级时不发送空 reasoning', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(sse({ type: 'response.text.delta', delta: 'OK' }));
  vi.stubGlobal('fetch', http);
  const profile = { ...request.profile, baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', thinkingEnabled: true };
  await Array.fromAsync(streamLLM({ ...request, profile }));
  const body = JSON.parse(String(http.mock.calls[0]![1]?.body));
  expect(body.thinking).toEqual({ type: 'enabled' });
  expect(body).not.toHaveProperty('reasoning');
});

test.each(['ark.cn-beijing.volces.com', 'api.openai.com.proxy.example'])('%s 兼容旧事件名和分片参数，不强制 include', async host => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(sse(
    { type: 'response.reasoning_text.delta', delta: 'why' }, { type: 'response.text.delta', delta: 'OK' },
    { type: 'response.output_item.added', output_index: 0, item: {
      type: 'function_call', id: 'fc', call_id: 'a', name: 'read', arguments: '',
    } },
    { type: 'response.function_call_arguments.delta', item_id: 'fc', delta: '{"a":' },
    { type: 'response.function_call_arguments.delta', output_index: 0, delta: '2}' },
    { type: 'response.completed', response: {} },
  ));
  vi.stubGlobal('fetch', http);
  const profile = { ...request.profile, baseUrl: `https://${host}/api/v3` };
  const events = await Array.fromAsync(streamLLM({ ...request, profile, thinkingOverride: 'low' }));
  const body = JSON.parse(String(http.mock.calls[0]![1]?.body));
  expect(body).not.toHaveProperty('include');
  if (host.startsWith('ark.')) expect(body.thinking).toEqual({ type: 'enabled' });
  else expect(body).not.toHaveProperty('thinking');
  expect(events.slice(0, 3)).toEqual([
    { type: 'thinking_delta', text: 'why' }, { type: 'text_delta', text: 'OK' },
    { type: 'tool_call', call: { id: 'a', name: 'read', arguments: { a: 2 } } },
  ]);
});

test('Responses 上游失败不会把部分输出当作成功或暴露错误正文', async () => {
  vi.stubGlobal('fetch', async () => sse({ type: 'response.output_text.delta', delta: 'partial' },
    { type: 'response.failed', response: { error: { message: 'private' } } }));
  const events = await Array.fromAsync(streamLLM(request));
  expect(events.at(-1)?.type).toBe('error');
  expect(JSON.stringify(events)).not.toContain('private');
});
