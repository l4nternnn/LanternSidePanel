import type { Citation, ToolCall, ToolResult } from '../../shared/types';
import { webUrl } from '../../shared/url';
import type { ContentPart, MediaPart, StreamMessage, StreamRequest } from './types';

const budgets = { minimal: 1024, low: 2048, medium: 4096, high: 8192, xhigh: 16384 };

export function thinkingSettings({ profile, thinkingOverride = 'auto' }: StreamRequest) {
  if (thinkingOverride === 'off') return { enabled: false };
  if (thinkingOverride === 'auto') {
    const level = profile.thinkingLevel;
    const budget = profile.thinkingBudget ?? (level ? budgets[level] : undefined);
    return { enabled: !!profile.thinkingEnabled, level, budget };
  }
  return { enabled: true, level: thinkingOverride, budget: budgets[thinkingOverride] };
}

// Parallel results and any following screenshots share one user turn.
export function groupedMessages(messages: StreamMessage[]) {
  type UserTurn = { role: 'user'; results: ToolResult[]; content: string | ContentPart[] };
  const groups: (Extract<StreamMessage, { role: 'assistant' }> | UserTurn)[] = [];
  for (const message of messages) {
    if (message.role === 'system') continue;
    if (message.role === 'assistant') {
      groups.push(message);
      continue;
    }
    const previous = groups.at(-1);
    if (previous?.role !== 'user') {
      groups.push(message.role === 'tool' ? { role: 'user', results: [message], content: [] }
        : { ...message, results: [] });
    } else if (message.role === 'tool') previous.results.push(message);
    else previous.content = [...parts(previous.content), ...parts(message.content)];
  }
  return groups;
}

export function localTools({ tools = [], nativeSearch }: StreamRequest) {
  return nativeSearch ? tools.filter(t => t.name !== 'web_search') : tools;
}

export function parts(content: string | ContentPart[]): ContentPart[] {
  return typeof content === 'string' ? [{ type: 'text', text: content }] : content;
}

export function dataUrl(part: MediaPart) {
  return 'dataUrl' in part ? part.dataUrl : `data:${part.mimeType};base64,${part.base64}`;
}

export function base64(part: MediaPart) {
  return 'base64' in part ? part.base64 : part.dataUrl.slice(part.dataUrl.indexOf(',') + 1);
}

export function toolCall(id: string | undefined, name: string | undefined, input: unknown): ToolCall {
  const args = typeof input === 'string' ? JSON.parse(input || '{}') : input;
  if (!id || !name || !args || typeof args !== 'object' || Array.isArray(args)) throw new SyntaxError();
  return { id, name, arguments: args };
}

export function addCitation(citations: Map<string, Citation>, url?: string, title?: string, snippet?: string) {
  if (!url || !webUrl(url)) return;
  const current = citations.get(url);
  citations.set(url, { ...current, title: title || current?.title || url, url, ...(snippet && { snippet }) });
}
