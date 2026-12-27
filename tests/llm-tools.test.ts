import { expect, test, vi } from 'vitest';
import { streamLLM } from '../src/lib/llm';
import type { StreamRequest } from '../src/lib/llm/types';

const tool = { name: 'read_page', description: 'Read page', parameters: { type: 'object', properties: {} } };
const dataUrl = 'data:image/png;base64,YWJj';
const text = { type: 'text', text: 'Read' } as const;
const png = { type: 'image', mimeType: 'image/png', dataUrl } as const;
const pdf = { type: 'document', mimeType: 'application/pdf', base64: 'JVBERg==' } as const;

test.each([
  ['openai-compatible', { choices: [{ delta: { tool_calls: [
    { index: 0, id: 'c1', type: 'function', function: { name: 'read_page', arguments: '{}' } },
  ] }, finish_reason: 'stop' }] }, {
    messages: [{ role: 'user', content: [text, { type: 'image_url', image_url: { url: dataUrl } }] }],
    tools: [{ type: 'function', function: tool }],
  }],
  ['openai-responses', { type: 'response.output_item.done', output_index: 0, item: {
    type: 'function_call', call_id: 'c1', name: 'read_page', arguments: '{}',
  } }, {
    input: [{ role: 'user', content: [{ type: 'input_text', text: 'Read' }, { type: 'input_image', image_url: dataUrl }] }],
    tools: [{ type: 'function', ...tool }],
  }],
  ['anthropic', { type: 'content_block_start', index: 0, content_block: {
    type: 'tool_use', id: 'c1', name: 'read_page', input: {},
  } }, {
    messages: [{ role: 'user', content: [text,
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'YWJj' } },
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERg==' } },
    ] }],
    tools: [{ name: 'read_page', description: 'Read page', input_schema: tool.parameters }],
  }],
  ['gemini', { candidates: [{ content: { parts: [{ functionCall: { id: 'c1', name: 'read_page', args: {} } }] } }] }, {
    contents: [{ role: 'user', parts: [{ text: 'Read' },
      { inlineData: { mimeType: 'image/png', data: 'YWJj' } }, { inlineData: { mimeType: 'application/pdf', data: 'JVBERg==' } },
    ] }],
    tools: [{ functionDeclarations: [{ name: 'read_page', description: 'Read page', parametersJsonSchema: tool.parameters }] }],
  }],
] as const)('%s 多模态请求支持纯工具回合，不误报空流', async (protocol, chunk, body) => {
  const http = vi.fn<typeof fetch>().mockResolvedValue(new Response(`data: ${JSON.stringify(chunk)}\n\n`));
  vi.stubGlobal('fetch', http);
  const request: StreamRequest = {
    profile: { id: 'p', name: 'Test', protocol, model: 'demo', apiKey: 'test-only',
      baseUrl: 'https://model.example', maxContextChars: 64000 },
    signal: new AbortController().signal, tools: [tool],
    messages: [{ role: 'user', content: protocol === 'anthropic' || protocol === 'gemini' ? [text, png, pdf] : [text, png] }],
  };
  const events = await Array.fromAsync(streamLLM(request));
  expect(JSON.parse(String(http.mock.calls[0]![1]?.body))).toMatchObject(body);
  expect(events).toMatchObject([
    { type: 'tool_call', call: { id: 'c1', name: 'read_page', arguments: {} } },
    { type: 'provider_turn', rawProviderTurn: expect.anything() },
    { type: 'done' },
  ]);
});
