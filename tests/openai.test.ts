import { expect, test, vi } from 'vitest';
import { streamOpenAI } from '../src/lib/llm/openai';

const request = {
  profile: {
    id: 'local', name: '测试', protocol: 'openai-compatible' as const,
    baseUrl: 'https://model.example/proxy/v1///', apiKey: 'test-only', model: 'demo',
    maxContextChars: 32000,
  },
  messages: [{ role: 'user' as const, content: '正文' }],
  signal: new AbortController().signal,
};

test('推理流按字段优先级分流，省略采样参数并读取空 choices 的用量', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(new Response([
    'data: {"choices":[{"delta":{"reasoning_content":"甲","reasoning":"重复"}}]}',
    'data: {"choices":[{"delta":{"reasoning":"乙","reasoning_details":[{"text":"重复"}]}}]}',
    'data: {"choices":[{"delta":{"reasoning_details":[{"text":"丙"},{"text":"丁"}],"content":"结论"}}]}',
    'data: {"choices":[],"usage":{"prompt_tokens":9,"completion_tokens":8,"completion_tokens_details":{"reasoning_tokens":6},"total_tokens":17}}',
    'data: [DONE]',
  ].join('\n\n')));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(streamOpenAI({
    ...request, profile: { ...request.profile, omitSamplingParams: true },
  }));
  expect(events).toEqual([
    { type: 'thinking_delta', text: '甲' }, { type: 'thinking_delta', text: '乙' },
    { type: 'thinking_delta', text: '丙丁' }, { type: 'text_delta', text: '结论' },
    { type: 'usage', usage: { inputTokens: 9, outputTokens: 8, thinkingTokens: 6, totalTokens: 17 } },
    { type: 'done' },
  ]);
  const body = JSON.parse(String(http.mock.calls[0]![1]?.body));
  expect(body.stream_options).toEqual({ include_usage: true });
  expect(body).not.toHaveProperty('temperature');
  expect(body).not.toHaveProperty('reasoning_effort');
});

test('按 index 拼接并行调用，保留同轮推理并按请求覆盖思考等级', async () => {
  const chunks = [
    { reasoning_content: 'plan', tool_calls: [{ index: 0, id: 'a', function: { name: 'read_', arguments: '{"n":' } }] },
    { tool_calls: [{ index: 1, id: 'b', function: { name: 'capture', arguments: '{}' } }] },
    { tool_calls: [{ index: 0, function: { name: 'page', arguments: '1}' } }] },
  ];
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(
    chunks.map(delta => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`).join('') + 'data: [DONE]'))
    .mockResolvedValueOnce(new Response('data: {"choices":[{"delta":{"content":"OK"}}]}'));
  vi.stubGlobal('fetch', http);
  const profile = { ...request.profile, thinkingEnabled: true, thinkingLevel: 'low' as const };
  const events = await Array.fromAsync(streamOpenAI({ ...request, profile, thinkingOverride: 'high' }));
  expect(events.filter(e => e.type === 'tool_call').map(e => e.call)).toEqual([
    { id: 'a', name: 'read_page', arguments: { n: 1 } }, { id: 'b', name: 'capture', arguments: {} },
  ]);
  const rawProviderTurn = events.find(e => e.type === 'provider_turn')!.rawProviderTurn;
  await Array.fromAsync(streamOpenAI({ ...request, profile, thinkingOverride: 'off', messages: [
    ...request.messages, { role: 'assistant', content: '', rawProviderTurn },
    { role: 'tool', id: 'a', name: 'read_page', content: 'page' }, { role: 'tool', id: 'b', name: 'capture', content: 'ok' },
  ] }));
  const [first, next] = http.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(first.reasoning_effort).toBe('high');
  expect(next).not.toHaveProperty('reasoning_effort');
  expect(profile.thinkingLevel).toBe('low');
  expect(next.messages.slice(1)).toEqual([
    { role: 'assistant', content: null, reasoning_content: 'plan', tool_calls: [
      { id: 'a', type: 'function', function: { name: 'read_page', arguments: '{"n":1}' } },
      { id: 'b', type: 'function', function: { name: 'capture', arguments: '{}' } },
    ] },
    { role: 'tool', tool_call_id: 'a', content: 'page' }, { role: 'tool', tool_call_id: 'b', content: 'ok' },
  ]);
});

test('不执行参数不完整的调用，也不透传错误内容', async () => {
  const chunk = { choices: [{ delta: { tool_calls: [
    { index: 0, id: 'c', function: { name: 'read', arguments: '{"private":' } },
  ] } }] };
  vi.stubGlobal('fetch', async () => new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]`));
  const events = await Array.fromAsync(streamOpenAI({ ...request, uiLanguage: 'en' }));
  expect(events).toMatchObject([{ type: 'error', notice: { key: 'invalidStream' } }]);
  expect(JSON.stringify(events)).not.toContain('private');
});

test('JSON 400 同时提示参数错误和用量选项', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ error: { type: 'invalid_request_error' } }, { status: 400 }));
  expect(await Array.fromAsync(streamOpenAI(request))).toEqual([
    { type: 'error', message: expect.stringMatching(/400.*参数无效.*用量/) },
  ]);
});

test('不兼容的网关返回 400 后可手动关闭用量选项并启用采样', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('test-only', { status: 400 }))
    .mockResolvedValueOnce(new Response('data: {"choices":[{"delta":{"content":"成功"}}]}'));
  vi.stubGlobal('fetch', http);
  expect(await Array.fromAsync(streamOpenAI(request))).toEqual([
    { type: 'error', message: expect.stringMatching(/400.*用量/) },
  ]);
  const events = await Array.fromAsync(streamOpenAI({
    ...request, profile: { ...request.profile, includeUsage: false, omitSamplingParams: false },
  }));
  expect(events.at(-1)).toEqual({ type: 'done' });
  const body = JSON.parse(String(http.mock.calls[1]![1]?.body));
  expect(body).not.toHaveProperty('stream_options');
  expect(body.temperature).toEqual(expect.any(Number));
});

test('按兼容协议发送请求，跨 UTF-8 分包实时输出并在 [DONE] 停止', async () => {
  const bytes = new TextEncoder().encode(
    ': keep-alive\r\n\r\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\r\n\r\n' +
    'data: {"choices":[{"delta":{"content":"摘"}}]}\r\n\r\n' +
    'data: {"choices":[{"delta":{"content":"要"}}]}\n\n' +
    'data: [DONE]\n\ndata: {"choices":[{"delta":{"content":"多余"}}]}\n\n',
  );
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  })));
  vi.stubGlobal('fetch', fetch);
  expect(await Array.fromAsync(streamOpenAI(request))).toEqual([
    { type: 'text_delta', text: '摘' }, { type: 'text_delta', text: '要' }, { type: 'done' },
  ]);
  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe('https://model.example/proxy/v1/chat/completions');
  expect(init?.method).toBe('POST');
  const headers = new Headers(init?.headers);
  expect(headers.get('Authorization')).toBe('Bearer test-only');
  expect(headers.get('Content-Type')).toBe('application/json');
  expect(JSON.parse(String(init?.body))).toMatchObject({
    stream: true, model: 'demo', messages: [{ role: 'user', content: '正文' }],
  });
});

test.each([[401, 'API Key'], [429, '频率'], [500, '服务']] as const)(
  'HTTP %i 返回可读提示且不透传响应正文', async (status, hint) => {
    vi.stubGlobal('fetch', async () => new Response('test-only', { status }));
    const events = await Array.fromAsync(streamOpenAI(request));
    expect(events).toEqual([{ type: 'error', message: expect.stringContaining(hint) }]);
    expect(JSON.stringify(events)).toContain(String(status));
    expect(JSON.stringify(events)).not.toContain('test-only');
  },
);

test('连接失败时只显示安全的网络提示', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('test-only')));
  const events = await Array.fromAsync(streamOpenAI(request));
  expect(events).toEqual([{ type: 'error', message: expect.stringContaining('网络') }]);
  expect(JSON.stringify(events)).not.toContain('test-only');
});

test('首包前中止请求，不产生网络错误或完成事件', async () => {
  const controller = new AbortController();
  const started = Promise.withResolvers<void>();
  vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_, reject) => {
    init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    started.resolve();
  }));
  const events = Array.fromAsync(streamOpenAI({ ...request, signal: controller.signal }));
  await started.promise;
  controller.abort();
  expect(await events).toEqual([]);
});
