import type { ChatMessage, ChatRequest, ModelProfile, PanelEvent, SummaryRecord, UiLanguage } from '../../shared/types';
import { feedback, translator } from '../../shared/i18n';
import { promptUrl } from '../../shared/url';
import { inputBudget, promptLanguage, streamLLM } from './index';
import type { ContentPart, StreamMessage } from './types';
import { agentLoop } from '../agent/loop';
import type { AgentTools } from '../agent/tools';

function userContent(content: string, attachments: ChatMessage['attachments'] = [], limit = Infinity) {
  const images: ContentPart[] = [];
  let text = content;
  for (const file of attachments) {
    if (file.kind === 'image') images.push({ type: 'image', mimeType: file.mimeType, dataUrl: file.dataUrl });
    else text += `\n\n[${file.name}]\n${file.text}`;
  }
  const clipped = text.slice(0, limit);
  return {
    content: images.length ? [...(clipped ? [{ type: 'text' as const, text: clipped }] : []), ...images] : clipped,
    size: clipped.length, truncated: text.length > limit,
  };
}

export async function* chat(profile: ModelProfile, signal: AbortSignal, outputLanguage: string,
  record: SummaryRecord | undefined, history: ChatMessage[], question: string, uiLanguage: UiLanguage = 'zh-CN',
  options: Pick<ChatRequest, 'attachments' | 'thinkingOverride' | 'tabContext'> = {}, tools?: AgentTools): AsyncGenerator<PanelEvent> {
  const tr = translator(uiLanguage);
  const source = record?.recordType === 'chat' ? undefined : record;
  let system = tr(source ? 'chatPrompt' : 'agentPrompt', promptLanguage(outputLanguage, uiLanguage));
  if (options.tabContext) {
    const { title, url, sourceType } = options.tabContext;
    system += `\n${JSON.stringify({ title, url: promptUrl(url), sourceType })}`;
  }
  const budget = inputBudget(profile.maxContextChars) - system.length;
  const fallback = source ? tr('fallbackPrompt') : '';
  if (budget - question.length <= fallback.length) {
    yield { type: 'error', ...feedback(uiLanguage, { key: 'longQuestion' }) };
    return;
  }
  const input = userContent(question, options.attachments, budget - fallback.length);
  if (input.truncated) yield { type: 'warning', ...feedback(uiLanguage, { key: 'attachmentTruncated' }) };
  const available = budget - input.size;
  const summary = source?.summaryMarkdown.slice(0, available - fallback.length) ?? '';
  let remaining = available - summary.length;
  const previous = history.map(m => m.role === 'user' ? userContent(m.content, m.attachments)
    : { content: m.content, size: m.content.length });
  let start = history.length;
  // Keep the newest turns intact, never an answer detached from its question.
  for (let i = history.length - 1; i >= 0;) {
    const end = i;
    let size = 0;
    do { size += previous[i--]!.size; } while (i >= 0 && history[i + 1]!.role !== 'user');
    if (size + fallback.length > remaining || history[i + 1]!.role !== 'user') break;
    remaining -= size;
    start = i + 1;
    if (end === 0) break;
  }
  const messages: StreamMessage[] = [{ role: 'system', content: system }];
  if (source && summary) {
    let material = `${tr('sourcePrompt')}\n${source.extractedText}`;
    if (material.length > remaining) {
      material = source.chunkSummaries?.length
        ? `${tr('chunksPrompt')}\n${source.chunkSummaries.join('\n')}`.slice(0, remaining) : fallback;
    }
    messages.push({ role: 'user', content: material }, { role: 'assistant', content: summary });
  }
  for (let i = start; i < history.length; i++) {
    const m = history[i]!;
    messages.push(m.role === 'user' ? { role: 'user', content: previous[i]!.content } : { role: 'assistant', content: m.content });
  }
  messages.push({ role: 'user', content: input.content });
  const request = { profile, signal, uiLanguage, messages, thinkingOverride: options.thinkingOverride };
  if (tools) return yield* agentLoop(request, tools, question);
  for await (const event of streamLLM(request)) {
    if (event.type !== 'provider_turn') yield event;
  }
}
