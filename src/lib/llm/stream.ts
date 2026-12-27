import type { Citation, StreamEvent, TokenUsage, ToolCall, UiLanguage } from '../../shared/types';
import { feedback, type MessageKey } from '../../shared/i18n';
import { readSSE } from '../sse';

const codes = new Map<string, MessageKey>([
  ['context_length_exceeded', 'contextExceeded'], ['request_too_large', 'contextExceeded'],
  ['model_not_found', 'modelNotFound'], ['not_found_error', 'modelNotFound'], ['NOT_FOUND', 'modelNotFound'],
  ['insufficient_quota', 'quotaExceeded'], ['billing_error', 'quotaExceeded'],
  ['billing_hard_limit_reached', 'quotaExceeded'], ['insufficient_balance', 'quotaExceeded'],
  ['rate_limit_exceeded', 'rateLimited'], ['rate_limit_error', 'rateLimited'], ['RESOURCE_EXHAUSTED', 'rateError'],
  ['invalid_api_key', 'invalidCredential'], ['authentication_error', 'invalidCredential'], ['UNAUTHENTICATED', 'invalidCredential'],
  ['permission_denied', 'permissionDenied'], ['permission_error', 'permissionDenied'], ['PERMISSION_DENIED', 'permissionDenied'],
  ['overloaded', 'overloaded'], ['overloaded_error', 'overloaded'], ['UNAVAILABLE', 'overloaded'],
  ['invalid_request_error', 'invalidArgument'], ['INVALID_ARGUMENT', 'invalidArgument'],
]);

function classify(payload: unknown) {
  const root: unknown = Array.isArray(payload) ? payload[0] : payload;
  if (!root || typeof root !== 'object') return;
  const error = 'error' in root ? root.error ?? root : root;
  if (!error || typeof error !== 'object') return;
  const { code, type, status } = error as Record<string, unknown>;
  for (const value of [code, status, type]) {
    if (typeof value === 'string' && codes.has(value)) return codes.get(value);
  }
}

function httpError(status: number): MessageKey {
  return status === 401 || status === 403 ? 'authError'
    : status === 429 ? 'rateError' : status >= 500 ? 'serviceError' : 'requestError';
}

function visionUnsupported(body: string) {
  return /image|vision|multimodal|图片|图像|视觉/i.test(body)
    && /unsupported|not (?:supported|allowed|enabled)|does(?:n't| not) (?:support|accept)|only support|text.only|不支持/i.test(body);
}

function responseError(status: number, body: string): MessageKey {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Some proxies send plain text instead of an error envelope.
  }
  const text = body.replace(/[_-]/g, ' ');
  if ([400, 415, 422, 501].includes(status) && visionUnsupported(text)) return 'visionUnsupported';
  const unsupported = /unsupported|not (?:supported|allowed|permitted|implemented|available)|does(?:n't| not) (?:support|accept)|unknown (?:field|parameter|name)|unrecognized|unexpected|extra inputs|only supported|不支持/i;
  if ([400, 422, 501].includes(status) && unsupported.test(text) && /\btools?\b|function ?(?:call|declaration)|工具/i.test(text)) {
    return 'toolsUnsupported';
  }
  return classify(parsed) ?? httpError(status);
}

interface StreamOptions<T> {
  url: string;
  headers: Record<string, string>;
  body: object;
  signal: AbortSignal;
  uiLanguage?: UiLanguage;
  hints?: Record<number, MessageKey>;
  decode: (chunk: T, usage: TokenUsage) => Iterable<StreamEvent>;
  finish?: () => {
    calls?: ToolCall[];
    rawProviderTurn?: unknown;
    citations?: Map<string, Citation>;
    paused?: boolean;
  };
}

export async function* streamSSE<T>({ url, headers, body, signal, hints, decode, finish, uiLanguage }: StreamOptions<T>): AsyncGenerator<StreamEvent> {
  if (signal.aborted) return;
  try {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body), redirect: 'error', signal,
    });
    if (signal.aborted) return;
    if (!response.ok) {
      const { status } = response;
      const key = responseError(status, await response.text().catch(() => ''));
      if (signal.aborted) return;
      const hint = key === 'visionUnsupported' || key === 'toolsUnsupported' ? undefined : hints?.[status];
      yield { type: 'error', ...feedback(uiLanguage, { key, status, hint }) };
      return;
    }
    let received = false;
    const usage: TokenUsage = {};
    if (response.body) {
      chunks: for await (const { data, event } of readSSE(response.body, signal)) {
        if (signal.aborted) return;
        if (data.trim() === '[DONE]') break;
        if (!data.trim()) continue;
        const chunk = JSON.parse(data);
        if (event === 'error' || chunk?.error || chunk?.type === 'error') {
          const key = visionUnsupported(data) ? 'visionUnsupported' : classify(chunk) ?? 'upstreamError';
          yield { type: 'error', ...feedback(uiLanguage, { key }) };
          return;
        }
        for (const event of decode(chunk, usage)) {
          if (signal.aborted) return;
          if (event.type === 'done') break chunks;
          if (event.type === 'text_delta') received = true;
          yield event;
          if (event.type === 'error') return;
        }
      }
    }
    if (signal.aborted) return;
    // Finalize only on normal termination, including [DONE] and EOF on compatible gateways.
    const { calls, rawProviderTurn, citations, paused } = finish?.() ?? {};
    if (citations?.size) yield { type: 'citations', citations: [...citations.values()] };
    for (const call of calls ?? []) {
      if (signal.aborted) return;
      yield { type: 'tool_call', call };
    }
    if (signal.aborted) return;
    if (rawProviderTurn !== undefined && (received || calls?.length)) yield { type: 'provider_turn', rawProviderTurn };
    if (signal.aborted) return;
    if (Object.values(usage).some(Number.isFinite)) yield { type: 'usage', usage };
    if (!signal.aborted && !paused) {
      yield received || calls?.length ? { type: 'done' } : { type: 'error', ...feedback(uiLanguage, { key: 'emptyStream' }) };
    }
  } catch (error) {
    if (signal.aborted) return;
    // Never forward upstream bodies or exception messages: these may echo credentials.
    const key = error instanceof SyntaxError ? 'invalidStream' : 'networkError';
    yield { type: 'error', ...feedback(uiLanguage, { key }) };
  }
}
