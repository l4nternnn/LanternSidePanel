import type { MessageKey, Notice } from './i18n';

export type ThemeMode = 'system' | 'light' | 'dark';
export type UiLanguage = 'zh-CN' | 'en';
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
export type ThinkingOverride = 'off' | 'auto' | ThinkingLevel;

export type SearchApi = 'tavily' | 'deepseek' | 'metaso' | 'volcengine' | 'zhipu' | 'bocha' | 'exa' | 'brave' | 'serper' | 'searxng';
export type BuiltinSearch = 'native' | 'keyless-ddg' | 'keyless-bing' | 'keyless-google';
export type SearchProviderType = SearchApi | BuiltinSearch;
export type SendShortcut = 'enter' | 'shift-enter';

export interface SearchProviderConfig {
  id: string;
  name: string;
  type: SearchProviderType;
  baseUrl: string;
  apiKey: string;
  searchEngine?: string;
  authHeader?: string;
}
export type PublicSearchProvider = Omit<SearchProviderConfig, 'apiKey'> & { hasApiKey: boolean };
export type BackupSearchProvider = Omit<SearchProviderConfig, 'apiKey'> & { apiKey?: string };

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  content?: string;
  publishedDate?: string;
  siteName?: string;
  score?: number;
}

export interface UrlExtractResult {
  url: string;
  title?: string;
  content: string;
}

export interface PendingSelection {
  id: string;
  text: string;
  title: string;
  rawUrl: string;
  tabId: number;
  createdAt: number;
}

export interface ModelProfile {
  id: string;
  name: string;
  protocol: 'openai-compatible' | 'openai-responses' | 'anthropic' | 'gemini';
  baseUrl: string;
  apiKey: string;
  model: string;
  maxContextChars: number;
  thinkingEnabled?: boolean;
  thinkingBudget?: number;
  thinkingLevel?: ThinkingLevel;
  includeUsage?: boolean;
  omitSamplingParams?: boolean;
}

export interface TokenUsage {
  inputTokens?: number;
  outputTokens?: number;
  thinkingTokens?: number;
  totalTokens?: number;
}

export type PublicProfile = Omit<ModelProfile, 'apiKey'> & { hasApiKey: boolean };
export type ProfileInput = Pick<ModelProfile, 'baseUrl' | 'model' | 'apiKey'> & Partial<ModelProfile>;

export interface PromptTemplate {
  id: string;
  name: string;
  systemPrompt: string;
  userPromptTemplate: string;
  isBuiltIn: boolean;
  recommendedFor: 'webpage' | 'video' | 'selection' | 'any';
}

export interface SubtitleTrack {
  id: string;
  label: string;
  languageCode: string;
  isAuto: boolean;
  url: string;
}

export interface ExtractedContent {
  sourceType: 'webpage' | 'youtube' | 'bilibili' | 'selection';
  rawUrl: string;
  normalizedUrl: string;
  title: string;
  text: string;
  charCount: number;
  extractionMethod: 'readability' | 'fallback-text' | 'subtitle' | 'metadata-fallback' | 'manual' | 'selection';
  videoId?: string;
  tracks?: SubtitleTrack[];
  activeTrackId?: string;
  segments?: { startSec: number; endSec?: number; text: string }[];
  description?: string;
  subtitleNotice?: string;
  subtitleNoticeKey?: MessageKey;
}

export interface SummaryRecord {
  id: string;
  recordType: 'page' | 'selection' | 'chat';
  normalizedUrl: string;
  rawUrl: string;
  title: string;
  domain: string;
  sourceType: ExtractedContent['sourceType'];
  extractedText: string;
  chunkSummaries?: string[];
  summaryMarkdown: string;
  thinkingText?: string;
  usage?: TokenUsage;
  profileName: string;
  modelId: string;
  templateId: string;
  activeTrackInfo?: Omit<SubtitleTrack, 'url'>;
  trackOptions?: Omit<SubtitleTrack, 'url'>[];
  createdAt: number;
  updatedAt: number;
}

export type MessageAttachment =
  | { kind: 'image'; name: string; mimeType: string; dataUrl: string }
  | { kind: 'text' | 'pdf' | 'page'; name: string; text: string; charCount: number; truncated?: boolean };

export interface ToolCallTrace {
  id: string;
  name: string;
  argumentsSummary: string;
  status: 'success' | 'error';
  durationMs: number;
  resultSummary: string;
  thumbnail?: string;
}

export interface ChatMessage {
  id: string;
  recordId: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: MessageAttachment[];
  toolCalls?: ToolCallTrace[];
  citations?: Citation[];
  thinkingText?: string;
  usage?: TokenUsage;
  modelId: string;
  createdAt: number;
}

export interface Citation {
  title: string;
  url: string;
  snippet?: string;
  siteName?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  id: string;
  name: string;
  content: string;
  isError?: boolean;
}

export type StreamEvent =
  | { type: 'progress'; message: string; notice?: Notice }
  | { type: 'chunk_summaries'; chunkSummaries: string[] }
  | { type: 'tool_call'; call: ToolCall }
  | { type: 'tool_call_start'; call: ToolCall }
  | { type: 'tool_call_result'; result: ToolResult; trace?: ToolCallTrace }
  | { type: 'provider_turn'; rawProviderTurn: unknown }
  | { type: 'citations'; citations: Citation[] }
  | { type: 'search_status'; status: 'searching' | 'completed' | 'unavailable' | 'failed' }
  | { type: 'thinking_delta'; text: string }
  | { type: 'usage'; usage: TokenUsage }
  | { type: 'text_delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string; notice?: Notice };

export interface PageTarget { tabId: number; url: string }
export type CaptureRequest = { type: 'capture-tab' } & (PageTarget | { tabId?: undefined; url?: undefined });
export type CaptureResponse = { dataUrl: string; thumbnail?: string } | LocalizedError;
export type PreviewRequest = PageTarget & { type: 'preview'; trackId?: string };
export type SeekRequest = PageTarget & { type: 'seek'; seconds: number };
export type LocalizedError = { error: string; errorKey: MessageKey };
export type PreviewResponse = { page: ExtractedContent } | LocalizedError;
export interface ChatRequest {
  type: 'chat';
  recordId?: string;
  profileId?: string;
  question: string;
  thinkingOverride?: ThinkingOverride;
  webSearchEnabled?: boolean;
  searchProviderId?: string;
  attachments?: MessageAttachment[];
  tabContext?: PageTarget & { title: string; sourceType: ExtractedContent['sourceType'] };
}
export type PanelRequest =
  | (PageTarget & { type: 'start'; profileId?: string; templateId?: string; source?: ExtractedContent;
    trackOptions?: SummaryRecord['trackOptions'] })
  | { type: 'selection'; task: PendingSelection; profileId?: string; templateId?: string }
  | ChatRequest;
export type SelectionMessage = { type: 'selection-ready'; task: PendingSelection };
export type PanelEvent = Exclude<StreamEvent, { type: 'done' | 'provider_turn' }>
  | { type: 'done'; record?: SummaryRecord; turn?: ChatMessage[] }
  | { type: 'ping' } | { type: 'warning'; message: string; notice?: Notice };
export interface BackupSettings {
  templates: PromptTemplate[];
  preferences: Pick<PublicSettings, 'outputLanguage' | 'activeTemplateId' | 'activeProfileId'>
    & { theme?: ThemeMode; uiLanguage?: UiLanguage; activeSearchProviderId?: string; sendShortcut?: SendShortcut };
  profiles?: ModelProfile[];
  searchProviders?: BackupSearchProvider[];
}
export type ExportProfilesRequest = { type: 'export-profiles'; includeKeys: true };
export type ConnectionRequest = { type: 'test-connection'; input: ProfileInput };
export type ConnectionResult = { ok: true; latencyMs: number } | { ok: false; notice: Notice };
export type SearchTestRequest = { type: 'test-search-provider'; query?: string }
  & ({ input: SearchProviderConfig } | { id: string });
export type SearchTestResult = { ok: true; latencyMs: number; count: number } | { ok: false; notice: Notice };
export type SettingsRequest =
  | { type: 'get-profile' }
  | { type: 'save-onboarding-model'; input: ProfileInput }
  | { type: 'complete-onboarding'; search?: BuiltinSearch | SearchProviderConfig }
  | { type: 'restore-settings'; input: BackupSettings }
  | { type: 'save-template'; input: PromptTemplate }
  | { type: 'delete-template'; id: string }
  | { type: 'reset-templates' }
  | { type: 'activate-template'; id: string }
  | { type: 'set-language'; language: string }
  | { type: 'set-ui-language'; language: UiLanguage }
  | { type: 'set-theme'; theme: ThemeMode }
  | { type: 'set-send-shortcut'; sendShortcut: SendShortcut }
  | { type: 'save-search-provider'; input: SearchProviderConfig }
  | { type: 'activate-search-provider' | 'delete-search-provider'; id: string }
  | { type: 'save-profile'; input: ProfileInput }
  | { type: 'activate-profile' | 'copy-profile' | 'delete-profile'; id: string };
export interface PublicSettings {
  searchProviders: PublicSearchProvider[];
  activeSearchProviderId: string;
  sendShortcut: SendShortcut;
  onboardingCompleted?: boolean;
  profile: PublicProfile;
  profiles: PublicProfile[];
  activeProfileId: string;
  templates: PromptTemplate[];
  activeTemplateId: string;
  outputLanguage: string;
  uiLanguage: UiLanguage;
  theme: ThemeMode;
}
export type SettingsResponse = PublicSettings | LocalizedError;
export type SettingsMutation = Exclude<SettingsRequest, { type: 'get-profile' }>;
export type Mutate = (request: SettingsMutation) => Promise<SettingsResponse>;
