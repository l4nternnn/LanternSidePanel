import type { ModelProfile, StreamEvent, ThinkingOverride, ToolResult, UiLanguage } from '../../shared/types';

export type { Citation, ThinkingOverride, ToolCall, ToolResult } from '../../shared/types';

export type MediaPart = (
  | { type: 'image'; mimeType: string }
  | { type: 'document'; mimeType: 'application/pdf' }
) & ({ dataUrl: string } | { base64: string });

export type ContentPart = { type: 'text'; text: string } | MediaPart;

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type StreamMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string | ContentPart[] }
  | { role: 'assistant'; content: string; rawProviderTurn?: unknown }
  | ({ role: 'tool' } & ToolResult);

export interface StreamRequest {
  profile: ModelProfile;
  messages: StreamMessage[];
  tools?: ToolDefinition[];
  nativeSearch?: boolean;
  thinkingOverride?: ThinkingOverride;
  signal: AbortSignal;
  uiLanguage?: UiLanguage;
  maxOutputTokens?: number;
}

export type StreamAdapter = (request: StreamRequest) => AsyncGenerator<StreamEvent>;
