import { streamSSE } from './stream';
import { addCitation, base64, groupedMessages, localTools, parts, thinkingSettings, toolCall } from './turn';
import type { Citation, StreamAdapter, StreamMessage, StreamRequest } from './types';

interface Part {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
}

interface Chunk {
  candidates?: {
    content?: { parts?: Part[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
}

function contents(messages: StreamMessage[]) {
  let previous: Part[] = [];
  return groupedMessages(messages).map(m => {
    if (m.role === 'assistant') {
      previous = Array.isArray(m.rawProviderTurn) ? m.rawProviderTurn : [{ text: m.content }];
      return { role: 'model', parts: previous };
    }
    return { role: 'user', parts: [
      ...m.results.map(r => ({ functionResponse: {
        id: previous.some(p => p.functionCall?.id === r.id) ? r.id : undefined,
        name: r.name, response: r.isError ? { error: r.content } : { result: r.content },
      } })),
      ...parts(m.content).map(p => p.type === 'text' ? { text: p.text }
        : { inlineData: { mimeType: p.mimeType, data: base64(p) } }),
    ] };
  });
}

function supportsMinimal(model: string) {
  return /^gemini-3(?:\.(?:6-flash|[15]-flash-lite)|-flash)(-|$)/.test(model);
}

function thinkingConfig(request: StreamRequest, model: string, modern: boolean) {
  const { enabled, level, budget } = thinkingSettings(request);
  if (/^gemini-2\.5[.-]/.test(model)) {
    if (enabled) return { includeThoughts: true, thinkingBudget: budget ?? -1 };
    if (request.thinkingOverride === 'off') return { includeThoughts: false, thinkingBudget: model.includes('-pro') ? 128 : 0 };
  }
  if (!modern) return;
  if (request.thinkingOverride === 'off') {
    return { includeThoughts: false, ...(supportsMinimal(model) && { thinkingLevel: 'MINIMAL' }) };
  }
  if (!enabled) return;
  const supported = level === 'minimal' ? supportsMinimal(model)
    : level === 'xhigh' ? /^gemini-4-(neon|hydrogen)(-|$)/.test(model)
    : level === 'medium' ? !/^gemini-3-pro(-|$)/.test(model) : true;
  return { includeThoughts: true, thinkingLevel: supported ? level?.toUpperCase() : undefined };
}

export const streamGemini: StreamAdapter = async function* (request) {
  const { profile, messages, signal, uiLanguage, maxOutputTokens } = request;
  if (signal.aborted) return;
  const model = profile.model.replace(/^models\//, '');
  const base = profile.baseUrl.replace(/\/+$/, '').replace(/\/v1beta$/, '');
  const modern = /^gemini-[34][.-]/.test(model);
  const thinking = thinkingConfig(request, model, modern);
  const declarations = localTools(request).map(({ name, description, parameters }) =>
    ({ name, description, parametersJsonSchema: parameters }));
  const tools = [
    ...(declarations.length ? [{ functionDeclarations: declarations }] : []),
    ...(request.nativeSearch && (modern || !declarations.length) ? [{ googleSearch: {} }] : []),
  ];
  if (request.nativeSearch && !modern && declarations.length) yield { type: 'search_status', status: 'unavailable' };
  const system = messages.filter(m => m.role === 'system').map(m => ({ text: m.content }));
  const turn: Part[] = [];
  const citations = new Map<string, Citation>();
  yield* streamSSE<Chunk>({
    url: `${base}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
    headers: profile.apiKey ? { 'x-goog-api-key': profile.apiKey } : {},
    body: {
      systemInstruction: system.length ? { parts: system } : undefined,
      contents: contents(messages),
      tools: tools.length ? tools : undefined,
      generationConfig: thinking || maxOutputTokens ? { maxOutputTokens, thinkingConfig: thinking } : undefined,
    },
    signal, uiLanguage,
    *decode({ candidates, usageMetadata }, usage) {
      for (const part of candidates?.[0]?.content?.parts ?? []) {
        turn.push(part);
        if (typeof part.text !== 'string' || !part.text) continue;
        yield { type: part.thought === true ? 'thinking_delta' : 'text_delta', text: part.text };
      }
      for (const { web } of candidates?.[0]?.groundingMetadata?.groundingChunks ?? []) {
        addCitation(citations, web?.uri, web?.title);
      }
      if (usageMetadata) {
        usage.inputTokens = usageMetadata.promptTokenCount ?? usage.inputTokens;
        usage.outputTokens = usageMetadata.candidatesTokenCount ?? usage.outputTokens;
        usage.thinkingTokens = usageMetadata.thoughtsTokenCount ?? usage.thinkingTokens;
        usage.totalTokens = usageMetadata.totalTokenCount ?? usage.totalTokens;
      }
    },
    finish() {
      const calls = turn.flatMap(({ functionCall: fn }) =>
        fn ? [toolCall(fn.id ?? crypto.randomUUID(), fn.name, fn.args ?? {})] : []);
      return { calls, citations, rawProviderTurn: calls.length || tools.length ? turn : undefined };
    },
  });
};
