import { expect, test, vi } from 'vitest';
import { streamLLM } from '../src/lib/llm';
import type { StreamRequest } from '../src/lib/llm/types';

const request: StreamRequest = {
  profile: {
    id: 'a', name: 'Claude', protocol: 'anthropic', apiKey: 'test-only',
    baseUrl: 'https://model.example/proxy/', model: 'claude-sonnet-4-6',
    thinkingEnabled: true, thinkingBudget: 500, maxContextChars: 32000,
  },
  messages: [{ role: 'system', content: '规则' }, { role: 'user', content: '资料' }],
  signal: new AbortController().signal,
};

function sse(...chunks: object[]) {
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join(''));
}

test('Anthropic 工具结果回传全部签名、隐藏思考与分片输入', async () => {
  const hidden = { type: 'redacted_thinking', data: 'secret' };
  const tool = { type: 'tool_use', id: 'c', name: 'read', input: {} };
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(sse(
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'plan' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'abc' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'def' } },
    { type: 'content_block_start', index: 1, content_block: hidden },
    { type: 'content_block_start', index: 2, content_block: tool },
    { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: '{"n":' } },
    { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: '1}' } },
    { type: 'content_block_stop', index: 2 }, { type: 'message_stop' },
  )).mockResolvedValueOnce(sse({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'ok' } }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(streamLLM({ ...request, thinkingOverride: 'high' }));
  expect(events).toContainEqual({ type: 'tool_call', call: { id: 'c', name: 'read', arguments: { n: 1 } } });
  const rawProviderTurn = events.find(e => e.type === 'provider_turn')!.rawProviderTurn;
  await Array.fromAsync(streamLLM({ ...request, thinkingOverride: 'off', messages: [
    ...request.messages, { role: 'assistant', content: '', rawProviderTurn },
    { role: 'tool', id: 'c', name: 'read', content: 'ok' },
  ] }));
  const [first, next] = http.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(first.thinking.budget_tokens).toBeGreaterThan(1024);
  expect(next).not.toHaveProperty('thinking');
  expect(next.messages.slice(1)).toEqual([
    { role: 'assistant', content: [{ type: 'thinking', thinking: 'plan', signature: 'abcdef' }, hidden, { ...tool, input: { n: 1 } }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c', content: 'ok', is_error: false }] },
  ]);
});

test('原生搜索 pause_turn 自动续传服务端块，引用不触发本地工具', async () => {
  const search = { type: 'server_tool_use', name: 'web_search', id: 's', input: {} };
  const result = { type: 'web_search_tool_result', tool_use_id: 's', content: [
    { type: 'web_search_result', url: 'https://news.example', title: 'News', encrypted_content: 'opaque' },
  ] };
  const citation = { type: 'web_search_result_location', url: 'https://news.example', title: 'News', cited_text: 'snippet' };
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(sse(
    { type: 'content_block_start', index: 0, content_block: search },
    { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"query":"news"}' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: result },
    { type: 'message_delta', delta: { stop_reason: 'pause_turn' } }, { type: 'message_stop' },
  )).mockResolvedValueOnce(sse(
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: 'answer' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'citations_delta', citation } }, { type: 'message_stop' },
  ));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(streamLLM({ ...request, nativeSearch: true }));
  const body = JSON.parse(String(http.mock.calls[1]![1]?.body));
  expect(body.tools).toMatchObject([{ type: 'web_search_20250305', name: 'web_search' }]);
  expect(body.messages.at(-1)).toEqual({ role: 'assistant', content: [{ ...search, input: { query: 'news' } }, result] });
  expect(events.some(e => e.type === 'tool_call' || e.type === 'error')).toBe(false);
  expect(events).toContainEqual({ type: 'citations', citations: [{ url: citation.url, title: 'News', snippet: 'snippet' }] });
  expect(events.filter(e => e.type === 'done')).toHaveLength(1);
});

test('JSON 401 同时提示密钥和组织直连策略', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: { type: 'authentication_error' } }, { status: 401 }));
  expect(await Array.fromAsync(streamLLM(request))).toEqual([
    { type: 'error', message: expect.stringMatching(/401.*密钥无效.*组织.*直连/) },
  ]);
});

test('401 提示检查组织直连策略，不回显上游正文', async () => {
  vi.stubGlobal('fetch', async () => new Response('CORS requests are not allowed for this Organization test-only', { status: 401 }));
  const result = await Array.fromAsync(streamLLM(request));
  expect(result).toEqual([{ type: 'error', message: expect.stringMatching(/401.*组织.*直连.*代理/) }]);
  expect(JSON.stringify(result)).not.toContain('test-only');
});

test('Anthropic 原生直连按块读取思考和回答，忽略心跳与签名，归集累计用量', async () => {
  const stream = [
    { type: 'message_start', message: { usage: { input_tokens: 30, output_tokens: 1 } } },
    { type: 'content_block_start', content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: '分析' } },
    { type: 'ping' },
    { type: 'content_block_delta', delta: { type: 'signature_delta', signature: 'opaque' } },
    { type: 'content_block_stop' },
    { type: 'content_block_start', content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', delta: { type: 'text_delta', text: '结论' } },
    { type: 'content_block_stop' },
    { type: 'message_delta', usage: { output_tokens: 12 } },
    { type: 'message_stop' },
    { type: 'error' },
  ].map(chunk => `event: ${chunk.type}\ndata: ${JSON.stringify(chunk)}\n\n`).join('');
  const http = vi.fn<typeof fetch>().mockResolvedValue(new Response(stream));
  vi.stubGlobal('fetch', http);
  expect(await Array.fromAsync(streamLLM(request))).toEqual([
    { type: 'thinking_delta', text: '分析' }, { type: 'text_delta', text: '结论' },
    { type: 'usage', usage: { inputTokens: 30, outputTokens: 12, totalTokens: 42 } }, { type: 'done' },
  ]);
  const [url, init] = http.mock.calls[0]!;
  expect(url).toBe('https://model.example/proxy/v1/messages');
  expect(init?.method).toBe('POST');
  expect(Object.fromEntries(new Headers(init?.headers))).toMatchObject({
    'x-api-key': 'test-only', 'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json',
  });
  const body = JSON.parse(String(init?.body));
  expect(body).toMatchObject({
    system: '规则', stream: true, messages: [{ role: 'user', content: '资料' }],
    thinking: { type: 'enabled', budget_tokens: 1024 },
  });
  expect(body.max_tokens).toBeGreaterThan(body.thinking.budget_tokens);
});
