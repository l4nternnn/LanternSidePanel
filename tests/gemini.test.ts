import { expect, test, vi } from 'vitest';
import { streamLLM } from '../src/lib/llm';

test.each([
  ['gemini-3.6-flash', { includeThoughts: false, thinkingLevel: 'MINIMAL' }],
  ['gemini-3-pro', { includeThoughts: false }],
  ['models/gemini-4-neon', { includeThoughts: false }],
] as const)('%s 显式关闭思考时只发送支持的最低等级', async (model, expected) => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(new Response('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}'));
  vi.stubGlobal('fetch', http);
  await Array.fromAsync(streamLLM({
    profile: { id: 'g', name: 'Gemini', protocol: 'gemini', apiKey: 'test-only', thinkingEnabled: true,
      thinkingLevel: 'high', baseUrl: 'https://model.example', model, maxContextChars: 32000 },
    messages: [], signal: new AbortController().signal, thinkingOverride: 'off',
  }));
  expect(JSON.parse(String(http.mock.calls[0]![1]?.body)).generationConfig?.thinkingConfig).toEqual(expected);
});

test('Gemini 数组包装的 HTTP 错误按内部状态分类', async () => {
  vi.stubGlobal('fetch', async () => Response.json([{ error: { code: 400, status: 'INVALID_ARGUMENT' } }], { status: 400 }));
  const events = await Array.fromAsync(streamLLM({
    profile: { id: 'g', name: 'Gemini', protocol: 'gemini', apiKey: 'test-only',
      baseUrl: 'https://model.example', model: 'gemini', maxContextChars: 32000 },
    messages: [], signal: AbortSignal.timeout(5000),
  }));
  expect(events).toEqual([{ type: 'error', message: expect.stringMatching(/400.*参数无效/) }]);
});

test('Gemini 2.5 auto 继承等级预算，无 ID 的并行调用在一条消息中回传且不添加 ID', async () => {
  const parts = [{ functionCall: { name: 'first', args: {} } }, { functionCall: { name: 'second', args: {} } }];
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(
    `data: ${JSON.stringify({ candidates: [{ content: { parts } }] })}`))
    .mockResolvedValueOnce(new Response('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}'));
  vi.stubGlobal('fetch', http);
  const profile = { id: 'g', name: 'Gemini', protocol: 'gemini' as const, apiKey: 'test-only',
    baseUrl: 'https://model.example', model: 'gemini-2.5-flash', maxContextChars: 32000,
    thinkingEnabled: true, thinkingLevel: 'high' as const };
  const signal = new AbortController().signal;
  const events = await Array.fromAsync(streamLLM({ profile, signal, messages: [], thinkingOverride: 'auto' }));
  const results = events.filter(e => e.type === 'tool_call').map(({ call }) =>
    ({ role: 'tool' as const, id: call.id, name: call.name, content: 'ok' }));
  expect(new Set(results.map(r => r.id)).size).toBe(2);
  const rawProviderTurn = events.find(e => e.type === 'provider_turn')!.rawProviderTurn;
  await Array.fromAsync(streamLLM({ profile, signal, thinkingOverride: 'off', messages: [
    { role: 'assistant', content: '', rawProviderTurn }, ...results,
  ] }));
  const [first, next] = http.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(next.contents).toEqual([{ role: 'model', parts }, { role: 'user', parts: [
    { functionResponse: { name: 'first', response: { result: 'ok' } } },
    { functionResponse: { name: 'second', response: { result: 'ok' } } },
  ] }]);
  expect(first.generationConfig.thinkingConfig.thinkingBudget).toBeGreaterThan(0);
  expect(next.generationConfig.thinkingConfig).toEqual({ includeThoughts: false, thinkingBudget: 0 });
});

test.each([
  ['gemini-3.8-flash', 'minimal', true, { includeThoughts: true }],
  ['gemini-4-carbon', 'minimal', true, { includeThoughts: true }],
  ['gemini-3.6-flash', 'minimal', true, { includeThoughts: true, thinkingLevel: 'MINIMAL' }],
  ['gemini-3.5-flash-lite', undefined, true, { includeThoughts: true }],
  ['gemini-2.0-flash', 'high', true, undefined],
  ['gemini-3.8-flash', 'high', false, undefined],
] as const)('Gemini %s 等级 %s 启用 %s，正确映射多轮、分流及自然结束', async (model, thinkingLevel, thinkingEnabled, config) => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(new Response([
    'data: {"candidates":[{"content":{"parts":[{"thought":true,"text":"分析"},{"thoughtSignature":"opaque"}]}}],"usageMetadata":{"promptTokenCount":20,"thoughtsTokenCount":1}}',
    'data: {"candidates":[{"content":{"parts":[{"text":"正文"}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":20,"thoughtsTokenCount":3,"candidatesTokenCount":4,"totalTokenCount":27}}',
  ].join('\n\n')));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(streamLLM({
    profile: {
      id: 'g', name: 'Gemini', protocol: 'gemini', apiKey: 'test-only',
      baseUrl: 'https://model.example/', model, thinkingLevel, thinkingEnabled, maxContextChars: 32000,
    },
    messages: [
      { role: 'system', content: '规则' }, { role: 'user', content: '正文' },
      { role: 'assistant', content: '前文' }, { role: 'user', content: '追问' },
    ],
    signal: new AbortController().signal,
  }));
  const [url, init] = http.mock.calls[0]!;
  expect(url).toBe(`https://model.example/v1beta/models/${model}:streamGenerateContent?alt=sse`);
  expect(init?.method).toBe('POST');
  expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-only');
  const body = JSON.parse(String(init?.body));
  expect(body.generationConfig?.thinkingConfig).toEqual(config);
  expect(body.systemInstruction).toEqual({ parts: [{ text: '规则' }] });
  expect(body.contents).toEqual([
    { role: 'user', parts: [{ text: '正文' }] },
    { role: 'model', parts: [{ text: '前文' }] },
    { role: 'user', parts: [{ text: '追问' }] },
  ]);
  expect(events).toEqual([
    { type: 'thinking_delta', text: '分析' }, { type: 'text_delta', text: '正文' },
    { type: 'usage', usage: { inputTokens: 20, outputTokens: 4, thinkingTokens: 3, totalTokens: 27 } },
    { type: 'done' },
  ]);
});

test.each([
  ['gemini-2.0-flash', false, undefined],
  ['gemini-2.5-flash', false, { includeThoughts: true, thinkingBudget: expect.any(Number) }],
  ['models/gemini-3.8-flash', true, { includeThoughts: true, thinkingLevel: 'HIGH' }],
  ['gemini-4-neon', true, { includeThoughts: true, thinkingLevel: 'HIGH' }],
] as const)('%s 按代际组合工具和思考参数，保留跨包签名、函数 ID 和增量来源', async (model, mixed, config) => {
  const parts = [{ thought: true, text: 'plan', thoughtSignature: 'sig1' },
    { functionCall: { id: 'c', name: 'read', args: { n: 1 } }, thoughtSignature: 'sig2' }];
  const chunks = parts.map((part, i) => ({ candidates: [{ content: { parts: [part] },
    groundingMetadata: mixed ? { groundingChunks: [{ web: { title: `News${i}`, uri: `https://${i}.example` } }] } : undefined,
  }] }));
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(
    chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('')))
    .mockResolvedValueOnce(new Response('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}'));
  vi.stubGlobal('fetch', http);
  const profile = { id: 'g', name: 'Gemini', protocol: 'gemini' as const, apiKey: 'test-only',
    baseUrl: 'https://model.example', model, maxContextChars: 32000 };
  const signal = new AbortController().signal;
  const events = await Array.fromAsync(streamLLM({ profile, signal, messages: [], thinkingOverride: 'high', nativeSearch: true,
    tools: [{ name: 'read', description: 'Read', parameters: { type: 'object' } }] }));
  const body = JSON.parse(String(http.mock.calls[0]![1]?.body));
  expect(body.tools.some((t: object) => 'googleSearch' in t)).toBe(mixed);
  expect(body.tools.some((t: object) => 'functionDeclarations' in t)).toBe(true);
  expect(body.generationConfig?.thinkingConfig).toEqual(config);
  expect(events).toContainEqual({ type: 'tool_call', call: { id: 'c', name: 'read', arguments: { n: 1 } } });
  if (mixed) expect(events).toContainEqual({ type: 'citations', citations: [
    { title: 'News0', url: 'https://0.example' }, { title: 'News1', url: 'https://1.example' },
  ] });
  const rawProviderTurn = events.find(e => e.type === 'provider_turn')!.rawProviderTurn;
  await Array.fromAsync(streamLLM({ profile, signal, messages: [
    { role: 'assistant', content: '', rawProviderTurn }, { role: 'tool', id: 'c', name: 'read', content: 'ok' },
  ] }));
  expect(JSON.parse(String(http.mock.calls[1]![1]?.body)).contents).toEqual([
    { role: 'model', parts }, { role: 'user', parts: [{ functionResponse: { id: 'c', name: 'read', response: { result: 'ok' } } }] },
  ]);
});
