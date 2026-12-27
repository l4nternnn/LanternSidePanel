import { expect, test, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { fetchUrl } from '../src/lib/agent/fetch';
import { agentLoop } from '../src/lib/agent/loop';
import type { StreamRequest } from '../src/lib/llm/types';

const provider = { type: 'tavily', name: 'Search', id: 's', baseUrl: 'https://search.example', apiKey: 'test-only' } as const;
const url = 'https://example.org/page';

function request(signal = new AbortController().signal): StreamRequest {
  return { profile: { protocol: 'openai-responses', id: 'p', name: 'Demo', baseUrl: 'https://llm.example',
    model: 'demo', apiKey: 'test-only', maxContextChars: 64000 }, signal, messages: [{ role: 'user', content: 'Q' }] };
}

function stream(...chunks: object[]) {
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join(''));
}

const capture = 'capture_current_page';
let captureTime = 0;
const jpeg = `data:image/jpeg;base64,${btoa('abc')}`;
test.each([
  ['anthropic', { type: 'content_block_start', content_block: { type: 'tool_use', id: 'c', name: capture, input: {} } },
    { type: 'content_block_start', content_block: { type: 'text', text: 'A' } },
    { messages: [{ role: 'user' }, { role: 'assistant' }, { role: 'user', content: [
      { type: 'tool_result', tool_use_id: 'c' }, { type: 'image', source: { data: 'YWJj' } },
    ] }] }],
  ['gemini', { candidates: [{ content: { parts: [{ functionCall: { id: 'c', name: capture, args: {} } }] } }] },
    { candidates: [{ content: { parts: [{ text: 'A' }] } }] },
    { contents: [{ role: 'user' }, { role: 'model' }, { role: 'user', parts: [
      { functionResponse: { id: 'c', name: capture } }, { inlineData: { data: 'YWJj' } },
    ] }] }],
  ['openai-compatible', { choices: [{ delta: { tool_calls: [
    { index: 0, id: 'c', function: { name: capture, arguments: '{}' } },
  ] } }] }, { choices: [{ delta: { content: 'A' } }] },
  { messages: [{ role: 'user' }, { role: 'assistant' }, { role: 'tool', tool_call_id: 'c' },
    { role: 'user', content: [{ type: 'image_url', image_url: { url: jpeg } }] }] }],
  ['openai-responses', { type: 'response.output_item.done', item: {
    type: 'function_call', call_id: 'c', name: capture, arguments: '{}',
  } }, { type: 'response.output_text.delta', delta: 'A' },
  { input: [{ role: 'user' }, { type: 'function_call', call_id: 'c' }, { type: 'function_call_output', call_id: 'c' },
    { role: 'user', content: [{ type: 'input_image', image_url: jpeg }] }] }],
] as const)('%s 截图工具续传保持消息顺序和图片', async (protocol, call, reply, expected) => {
  fakeBrowser.reset();
  await fakeBrowser.windows.create({ focused: true });
  await fakeBrowser.tabs.create({ active: true, url });
  vi.spyOn(performance, 'now').mockReturnValue(captureTime += 1000);
  vi.spyOn(fakeBrowser.tabs, 'captureVisibleTab').mockImplementation(async () => jpeg);
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(stream(call)).mockResolvedValueOnce(stream(reply));
  vi.stubGlobal('fetch', http);
  const input = request();
  input.profile.protocol = protocol;
  const events = await Array.fromAsync(agentLoop(input, { readPage: vi.fn(), target: { tabId: 1, url } }, 'Q'));
  expect(events.at(-1)).toEqual({ type: 'done' });
  expect(JSON.parse(String(http.mock.calls[1]![1]?.body))).toMatchObject(expected);
});

test.each([false, true])('搜索正文和日期仅送给模型，引用保留短摘要，预搜索=%s', async fallback => {
  const hit = { url, title: 'Source', content: 'Short', raw_content: 'Details' + 'x'.repeat(8000) + 'END',
    published_date: '2026-01-23' };
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(fallback ? new Response('Tools not supported', { status: 400 })
    : stream({ type: 'response.output_item.done', item: {
      type: 'function_call', call_id: 's', name: 'web_search', arguments: '{"query":"q"}',
    } })).mockResolvedValueOnce(Response.json({ results: [hit, { url: 'https://other.example', content: 'Snippet only' }] }))
    .mockResolvedValueOnce(stream({ type: 'response.output_text.delta', delta: 'Answer' }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(agentLoop(request(), { readPage: vi.fn(), search: provider }, 'Q'));
  const last = JSON.parse(String(http.mock.calls[2]![1]?.body)).input.at(-1);
  const text = fallback ? last.content[0].text : last.output;
  expect(text).toContain('Details');
  expect(text).toContain('2026-01-23');
  expect(text).toContain('Snippet only');
  expect(text).not.toContain('END');
  expect(events.find(e => e.type === 'citations')?.citations[0]).toEqual({ title: 'Source', url, snippet: 'Short' });
});

test('五步工具后禁用所有工具，用第五步的结果生成答案', async () => {
  const http = vi.fn<typeof fetch>();
  for (let i = 1; i <= 5; i++) {
    http.mockResolvedValueOnce(stream({ type: 'response.output_item.done', item: {
      type: 'function_call', call_id: `c${i}`, name: 'fetch_url', arguments: JSON.stringify({ url }),
    } })).mockResolvedValueOnce(new Response(`step ${i}`));
  }
  http.mockResolvedValueOnce(stream({ type: 'response.output_text.delta', delta: 'Answer' }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(agentLoop(request(), { readPage: vi.fn(), search: 'native' }, 'Q'));
  expect(events.slice(-2)).toEqual([{ type: 'text_delta', text: 'Answer' }, { type: 'done' }]);
  const body = JSON.parse(String(http.mock.calls.at(-1)![1]?.body));
  expect(body.tools).toBeUndefined();
  expect(body.input.at(-1)).toMatchObject({ call_id: 'c5', output: 'step 5' });
});

test('工具正文共享扣除历史、多模态文本和中间回答后的剩余预算', async () => {
  const input = request();
  input.profile.maxContextChars = 1000;
  input.messages.unshift({ role: 'system', content: 'S'.repeat(100) },
    { role: 'user', content: [{ type: 'text', text: 'Q'.repeat(50) }] }, { role: 'assistant', content: 'A'.repeat(49) });
  const http = vi.fn<typeof fetch>();
  for (const id of ['first', 'second']) {
    http.mockResolvedValueOnce(stream({ type: 'response.output_text.delta', delta: 'plan' },
      { type: 'response.output_item.done', item: {
        type: 'function_call', call_id: id, name: 'read_current_page', arguments: '{}',
      } }));
  }
  http.mockResolvedValueOnce(stream({ type: 'response.output_text.delta', delta: 'Answer' }));
  vi.stubGlobal('fetch', http);
  const readPage = vi.fn().mockResolvedValue({ page: { text: 'X'.repeat(400) } });
  await Array.fromAsync(agentLoop(input, { readPage, target: { tabId: 1, url } }, 'Q'));
  const body = JSON.parse(String(http.mock.calls[2]![1]?.body));
  expect(body.input.at(-3).output).toHaveLength(400);
  expect(body.input.at(-1).output).toHaveLength(192);
});

test.each(['native', 'keyless-ddg'] as const)('Responses 搜索来源互斥，保留非搜索工具与加密回合：%s', async search => {
  const reasoning = { type: 'reasoning', encrypted_content: 'opaque' };
  const call = { type: 'function_call', name: 'fetch_url', call_id: 'c1', arguments: '{"url":"about:blank"}' };
  const annotation = { type: 'url_citation', title: 'Source', url };
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(stream(
    { type: 'response.output_text.annotation.added', annotation },
    { type: 'response.completed', response: { output: [reasoning, call] } },
  )).mockResolvedValueOnce(stream(
    { type: 'response.output_text.delta', delta: 'Answer' },
    { type: 'response.output_text.annotation.added', annotation },
  ));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(agentLoop(request(), { readPage: vi.fn(), search }, 'Q'));
  const body = JSON.parse(String(http.mock.calls[1]![1]?.body));
  expect(body.tools).toMatchObject([
    { name: 'read_current_page' }, { name: 'capture_current_page' }, { name: 'fetch_url' },
    search === 'native' ? { type: 'web_search' } : { type: 'function', name: 'web_search' },
  ]);
  expect(body.input.slice(-3)).toMatchObject([reasoning, call, { type: 'function_call_output', call_id: 'c1' }]);
  expect(JSON.stringify(events)).not.toContain('opaque');
  expect(events.filter(e => e.type === 'citations').at(-1)?.citations).toEqual([{ title: 'Source', url }]);
  expect(events.at(-1)).toEqual({ type: 'done' });
});

test('Agent 无工具重试即使收到意外工具调用也不再执行或重试', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('Tools not supported', { status: 400 }))
    .mockImplementation(async () => stream({ type: 'response.completed', response: { output: [
      { type: 'function_call', name: 'read_current_page', call_id: 'c1', arguments: '{}' },
    ] } }));
  vi.stubGlobal('fetch', http);
  const readPage = vi.fn();
  const events = await Array.fromAsync(agentLoop(request(), { readPage, target: { tabId: 1, url } }, 'Q'));
  expect(http).toHaveBeenCalledTimes(2);
  expect(readPage).not.toHaveBeenCalled();
  expect(events.at(-1)?.type).toBe('error');
});

test('多次搜索按整轮唯一网址编号，模型与侧栏使用相同的引用顺序', async () => {
  const hit = { url, title: 'First', content: 'one' };
  const second = { url: 'https://other.example/', title: 'Second', content: 'two' };
  const search = (id: string) => stream({ type: 'response.completed', response: { output: [
    { type: 'function_call', name: 'web_search', call_id: id, arguments: '{"query":"q"}' },
  ] } });
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(search('a'))
    .mockResolvedValueOnce(Response.json({ results: [hit] })).mockResolvedValueOnce(search('b'))
    .mockResolvedValueOnce(Response.json({ results: [second, hit] }))
    .mockResolvedValueOnce(stream({ type: 'response.text.delta', delta: 'Answer' }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(agentLoop(request(), { readPage: vi.fn(), search: provider }, 'Q'));
  const body = JSON.parse(String(http.mock.calls[4]![1]?.body));
  expect(JSON.parse(body.input.at(-1).output)).toMatchObject([{ number: 2, url: second.url }, { number: 1, url }]);
  expect(events.filter(e => e.type === 'citations').at(-1)?.citations).toMatchObject([{ url }, { url: second.url }]);
});

test('不可取消的浏览器读取尚未返回时，停止仍立即结束流', async () => {
  const controller = new AbortController();
  const pending = Promise.withResolvers<void>();
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(stream({ type: 'response.completed', response: { output: [
    { type: 'function_call', name: 'read_current_page', call_id: 'c1', arguments: '{}' },
  ] } }));
  vi.stubGlobal('fetch', http);
  const events = Array.fromAsync(agentLoop(request(controller.signal), {
    target: { tabId: 1, url }, readPage: () => { pending.resolve(); return new Promise(() => {}); },
  }, 'Q'));
  await pending.promise;
  controller.abort();
  await expect(events).resolves.toMatchObject([{ type: 'tool_call_start' }]);
  expect(http).toHaveBeenCalledTimes(1);
}, 1000);

test('Chat Completions 不支持原生搜索时保留本地工具并提示', async () => {
  const input = request();
  input.profile.protocol = 'openai-compatible';
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(stream({ choices: [{ delta: { content: 'A' } }] }));
  vi.stubGlobal('fetch', http);
  const events = await Array.fromAsync(agentLoop(input, { readPage: vi.fn(), search: 'native' }, 'Q'));
  expect(events).toContainEqual(expect.objectContaining({ type: 'warning', message: expect.stringContaining('原生搜索') }));
  expect(JSON.parse(String(http.mock.calls[0]![1]?.body)).tools).toHaveLength(3);
});

test.each(['localhost', 'a.localhost.', '127.1', '0.0.0.0', '10.0.0.1', '172.16.5.1', '172.31.0.1', '192.168.1.1',
  '169.254.1.1', '[::1]', '[::ffff:127.0.0.1]', '[fe80::1]', '[fc00::1]', '[fd12::2]', 'printer.local.', 'intranet'])(
  'fetch_url 不请求或转交非公网地址 %s', async host => {
    vi.stubGlobal('fetch', vi.fn());
    await expect(fetchUrl(`http://${host}/`, provider, new AbortController().signal))
      .rejects.toMatchObject({ notice: { key: 'invalidExtractUrl' } });
    expect(fetch).not.toHaveBeenCalled();
  });

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

test('fetch_url 逐跳验证相对地址，拦截私网与第四次跳转，不回退', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(redirect('/next'))
    .mockResolvedValueOnce(redirect('http://192.168.1.1')).mockImplementation(async () => redirect('/loop'));
  vi.stubGlobal('fetch', http);
  const { signal } = new AbortController();
  await expect(fetchUrl(url, provider, signal)).rejects.toMatchObject({ notice: { key: 'invalidExtractUrl' } });
  expect(http).toHaveBeenCalledTimes(2);
  expect(http).toHaveBeenLastCalledWith('https://example.org/next', expect.objectContaining({ redirect: 'manual' }));
  await expect(fetchUrl(url, provider, signal)).rejects.toThrow();
  expect(http).toHaveBeenCalledTimes(6);
});

test('fetch_url 拒绝二进制、隐藏跳转和未声明长度的超限字节流，立即取消读取', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({ start(controller) {
    controller.enqueue(new Uint8Array(2 * 1024 * 1024));
    controller.enqueue(Uint8Array.of(1));
  }, cancel });
  const opaque = Response.error();
  Object.defineProperty(opaque, 'type', { value: 'opaqueredirect' });
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('data', { headers: { 'Content-Type': 'image/png' } }))
    .mockResolvedValueOnce(opaque).mockResolvedValueOnce(new Response(body, { headers: { 'Content-Type': 'text/plain' } }));
  vi.stubGlobal('fetch', http);
  for (let i = 1; i <= 3; i++) {
    await expect(fetchUrl(url, provider, new AbortController().signal)).rejects.toThrow();
    expect(http).toHaveBeenCalledTimes(i);
  }
  expect(cancel).toHaveBeenCalledOnce();
});

test('fetch_url 短文在提取失败后仍可读，Serper 地址统一规范化', async () => {
  const http = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('a < b'))
    .mockResolvedValueOnce(new Response(null, { status: 503 })).mockRejectedValueOnce(new TypeError());
  vi.stubGlobal('fetch', http);
  const { signal } = new AbortController();
  const serper = { ...provider, type: 'serper' as const, baseUrl: ' https://google.serper.dev/// ' };
  await expect(fetchUrl(url, serper, signal)).resolves.toBe('a < b');
  expect(http.mock.calls[1]![0]).toBe('https://scrape.serper.dev');
  await expect(fetchUrl(url, { ...serper, baseUrl: 'https://proxy.example' }, signal))
    .rejects.toMatchObject({ notice: { key: 'accessFailed' } });
  expect(http).toHaveBeenCalledTimes(3);
});

test.each(['SPA', 'HTTP', 'network', 'abort'])('fetch_url 自动回退到已配置的提取服务，取消时停止：%s', async mode => {
  const controller = new AbortController();
  const http = vi.fn<typeof fetch>().mockImplementationOnce(async () => {
    if (mode === 'abort') controller.abort();
    if (mode === 'network') throw new TypeError();
    return new Response(`<html><body>Loading<script>${'x'.repeat(300)}</script></body></html>`,
      { status: mode === 'HTTP' ? 503 : 200, headers: { 'Content-Type': 'text/html' } });
  }).mockResolvedValueOnce(Response.json({ results: [{ raw_content: '提取结果' }] }));
  vi.stubGlobal('fetch', http);
  const result = fetchUrl(url, provider, controller.signal);
  if (mode === 'abort') {
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(http).toHaveBeenCalledTimes(1);
  } else {
    await expect(result).resolves.toBe('提取结果');
    expect(http.mock.calls[1]![0]).toBe('https://search.example/extract');
  }
});

test('fetch_url 直接提取文章，拒绝无效地址和携带凭据的地址', async () => {
  const http = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', http);
  const { signal } = new AbortController();
  for (const target of ['file:///notes', 'javascript:void(0)', 'https://user:pass@example.org']) {
    await expect(fetchUrl(target, provider, signal)).rejects.toMatchObject({ notice: { key: 'invalidExtractUrl' } });
  }
  const article = '阅读正文。'.repeat(80);
  http.mockResolvedValueOnce(new Response(`<html><body><nav>导航</nav><article><p>${article}</p></article></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  expect(await fetchUrl(url, provider, signal)).toBe(article);
  expect(http).toHaveBeenCalledExactlyOnceWith(url, expect.objectContaining({ credentials: 'omit', signal }));
});
