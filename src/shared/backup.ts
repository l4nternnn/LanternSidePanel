import { exportHistory, importHistory, type HistoryData } from './history';
import { resolveSearchProvider } from '../lib/search/config';
import { send } from './client';
import { isUiLanguage, translator } from './i18n';
import { resolveProfile } from './profiles';
import { presets } from './templates';
import type { BackupSettings, BackupSearchProvider, LocalizedError, ModelProfile, Mutate, UiLanguage } from './types';
import { normalizeUrl, webUrl } from './url';

export interface Backup extends HistoryData, BackupSettings {
  version: 1;
}

export async function buildBackup(includeKeys: boolean): Promise<Backup | LocalizedError> {
  const state = await send({ type: 'get-profile' });
  if ('error' in state) return state;
  const { templates, outputLanguage, activeTemplateId, activeProfileId, theme, uiLanguage, activeSearchProviderId, sendShortcut } = state;
  const backup: Backup = {
    version: 1, ...await exportHistory(), templates,
    preferences: { outputLanguage, activeTemplateId, activeProfileId, theme, uiLanguage, activeSearchProviderId, sendShortcut },
    searchProviders: state.searchProviders.map(({ hasApiKey: _, ...provider }) => provider),
  };
  if (includeKeys === true) {
    const result = await send({ type: 'export-profiles', includeKeys: true });
    if ('error' in result) return result;
    backup.profiles = result.profiles;
    backup.searchProviders = result.searchProviders;
  }
  return backup;
}

export async function restoreBackup(text: string, language: UiLanguage, mutate: Mutate = send) {
  const data = parseBackup(text, language);
  const { templates, preferences, profiles, searchProviders } = data;
  await importHistory(data);
  const state = await mutate({ type: 'restore-settings', input: { templates, preferences, profiles, searchProviders } });
  return { state, counts: [data.summaries.length, data.messages.length, templates.length] };
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function filled(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim();
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function oneOf(value: unknown, choices: string[]) {
  return typeof value === 'string' && choices.includes(value);
}

function track(t: unknown) {
  return object(t) && filled(t.id) && filled(t.languageCode) && filled(t.label) && typeof t.isAuto === 'boolean'
    && Object.keys(t).every(k => ['id', 'languageCode', 'label', 'isAuto'].includes(k));
}

function common(row: unknown): row is Record<string, unknown> {
  return object(row) && filled(row.id) && filled(row.modelId) && count(row.createdAt)
    && (row.thinkingText === undefined || typeof row.thinkingText === 'string')
    && (row.usage === undefined || (object(row.usage) && Object.entries(row.usage).every(([key, value]) =>
      ['inputTokens', 'outputTokens', 'thinkingTokens', 'totalTokens'].includes(key) && count(value))));
}

function summary(row: unknown) {
  if (!common(row) || typeof row.rawUrl !== 'string') return false;
  const isSelection = row.recordType === 'selection';
  if (row.recordType === 'chat') {
    if (row.rawUrl !== '') return false;
  } else if (!isSelection) {
    if (!filled(row.rawUrl)) return false;
    const url = URL.parse(row.rawUrl);
    if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) return false;
  } else if (row.rawUrl.trim()) {
    const url = URL.parse(row.rawUrl);
    if (url && (url.username || url.password)) return false;
  }
  return oneOf(row.recordType, ['page', 'selection', 'chat']) && oneOf(row.sourceType, ['webpage', 'youtube', 'bilibili', 'selection'])
    && typeof row.normalizedUrl === 'string' && typeof row.domain === 'string' && typeof row.title === 'string'
    && typeof row.extractedText === 'string' && typeof row.summaryMarkdown === 'string'
    && filled(row.profileName) && filled(row.templateId) && count(row.updatedAt)
    && (row.chunkSummaries === undefined || (Array.isArray(row.chunkSummaries) && row.chunkSummaries.every(s => typeof s === 'string')))
    && (row.activeTrackInfo === undefined || track(row.activeTrackInfo))
    && (row.trackOptions === undefined || (Array.isArray(row.trackOptions) && row.trackOptions.every(track)))
    && Object.keys(row).every(k => ['id', 'recordType', 'normalizedUrl', 'rawUrl', 'title', 'domain', 'sourceType',
      'extractedText', 'chunkSummaries', 'summaryMarkdown', 'thinkingText', 'usage', 'profileName', 'modelId',
      'templateId', 'activeTrackInfo', 'trackOptions', 'createdAt', 'updatedAt'].includes(k));
}

function profile(p: unknown) {
  if (!object(p) || !filled(p.id) || !filled(p.baseUrl) || !filled(p.name) || !filled(p.model)
    || typeof p.protocol !== 'string' || typeof p.apiKey !== 'string' || p.apiKey !== p.apiKey.trim()) return false;
  return typeof resolveProfile(p as unknown as ModelProfile) !== 'string'
    && (p.thinkingLevel === undefined || oneOf(p.thinkingLevel, ['minimal', 'low', 'medium', 'high', 'xhigh']))
    && (p.thinkingBudget === undefined || count(p.thinkingBudget))
    && ['includeUsage', 'omitSamplingParams', 'thinkingEnabled'].every(k => p[k] === undefined || typeof p[k] === 'boolean')
    && Object.keys(p).every(k => ['id', 'name', 'protocol', 'baseUrl', 'apiKey', 'model', 'maxContextChars',
      'thinkingLevel', 'thinkingBudget', 'includeUsage', 'omitSamplingParams', 'thinkingEnabled'].includes(k));
}

function searchProvider(value: unknown) {
  if (!object(value) || !filled(value.id) || !filled(value.name) || !filled(value.baseUrl) || !filled(value.type)
    || !['apiKey', 'searchEngine', 'authHeader'].every(k => value[k] === undefined || typeof value[k] === 'string')
    || !Object.keys(value).every(k => ['id', 'name', 'baseUrl', 'type', 'apiKey', 'searchEngine', 'authHeader'].includes(k))) return false;
  const p = value as unknown as BackupSearchProvider;
  return typeof resolveSearchProvider({ ...p, apiKey: p.apiKey ?? '' }, undefined, true) !== 'string';
}

export function validSettings(data: unknown): data is BackupSettings {
  if (!object(data) || !object(data.preferences) || !Array.isArray(data.templates)) return false;
  const { outputLanguage, activeTemplateId, activeProfileId, theme, uiLanguage, activeSearchProviderId, sendShortcut } = data.preferences;
  return filled(outputLanguage) && filled(activeTemplateId) && filled(activeProfileId)
    && (theme === undefined || oneOf(theme, ['system', 'light', 'dark']))
    && (uiLanguage === undefined || isUiLanguage(uiLanguage))
    && (activeSearchProviderId === undefined || filled(activeSearchProviderId))
    && (sendShortcut === undefined || oneOf(sendShortcut, ['enter', 'shift-enter']))
    && Object.keys(data.preferences).every(k => ['outputLanguage', 'activeTemplateId', 'activeProfileId', 'theme', 'uiLanguage',
      'activeSearchProviderId', 'sendShortcut'].includes(k))
    && (data.searchProviders === undefined || (Array.isArray(data.searchProviders) && data.searchProviders.every(searchProvider)))
    && data.templates.every(t => object(t) && filled(t.id) && filled(t.name) && filled(t.systemPrompt)
      && filled(t.userPromptTemplate) && oneOf(t.recommendedFor, ['webpage', 'selection', 'video', 'any'])
      && t.isBuiltIn === presets.some(p => p.id === t.id)
      && Object.keys(t).every(k => ['id', 'name', 'systemPrompt', 'userPromptTemplate', 'isBuiltIn', 'recommendedFor'].includes(k)))
    && (data.profiles === undefined || (Array.isArray(data.profiles) && data.profiles.every(profile)));
}

function image(value: unknown) {
  return typeof value === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(value);
}

function attachment(a: unknown) {
  if (!object(a) || !filled(a.name)) return false;
  if (a.kind === 'image') return filled(a.mimeType) && image(a.dataUrl) && String(a.dataUrl).startsWith(`data:${a.mimeType};`)
    && Object.keys(a).every(k => ['kind', 'name', 'mimeType', 'dataUrl'].includes(k));
  return oneOf(a.kind, ['text', 'pdf', 'page']) && typeof a.text === 'string' && count(a.charCount)
    && (a.truncated === undefined || typeof a.truncated === 'boolean')
    && Object.keys(a).every(k => ['kind', 'name', 'text', 'charCount', 'truncated'].includes(k));
}

function trace(t: unknown) {
  return object(t) && filled(t.id) && filled(t.name) && oneOf(t.status, ['success', 'error']) && count(t.durationMs)
    && typeof t.argumentsSummary === 'string' && typeof t.resultSummary === 'string'
    && (t.thumbnail === undefined || image(t.thumbnail))
    && Object.keys(t).every(k => ['id', 'name', 'argumentsSummary', 'status', 'durationMs', 'resultSummary', 'thumbnail'].includes(k));
}

function citation(c: unknown) {
  return object(c) && filled(c.url) && !!webUrl(c.url) && filled(c.title)
    && ['snippet', 'siteName'].every(k => c[k] === undefined || typeof c[k] === 'string')
    && Object.keys(c).every(k => ['url', 'title', 'snippet', 'siteName'].includes(k));
}

function valid(data: unknown): data is Backup {
  if (!object(data) || data.version !== 1 || !Array.isArray(data.summaries) || !data.summaries.every(summary)
    || !Array.isArray(data.messages) || !validSettings(data)) return false;
  const ids = new Set(data.summaries.map(row => row.id));
  return data.messages.every(m => common(m) && ids.has(m.recordId) && oneOf(m.role, ['user', 'assistant'])
    && (m.attachments === undefined || (Array.isArray(m.attachments) && m.attachments.every(attachment)))
    && (m.toolCalls === undefined || (Array.isArray(m.toolCalls) && m.toolCalls.every(trace)))
    && (m.citations === undefined || (Array.isArray(m.citations) && m.citations.every(citation)))
    && typeof m.content === 'string' && Object.keys(m).every(k =>
      ['id', 'recordId', 'role', 'content', 'thinkingText', 'usage', 'modelId', 'createdAt', 'attachments', 'toolCalls', 'citations'].includes(k)));
}

export function mergeById<T extends { id: string }>(local: T[], incoming: T[]) {
  const rows = new Map(local.map(row => [row.id, row]));
  for (const row of incoming) rows.set(row.id, row);
  return Array.from(rows.values());
}

export function parseBackup(text: string, language: UiLanguage = 'zh-CN'): Backup {
  const data: unknown = JSON.parse(text);
  if (!valid(data)) throw new Error(translator(language)('invalidBackup'));
  for (const row of data.summaries) {
    const parsed = URL.parse(row.rawUrl);
    if (row.recordType === 'chat') {
      row.normalizedUrl = row.domain = '';
    } else if (parsed && /^https?:$/.test(parsed.protocol)) {
      row.normalizedUrl = normalizeUrl(row.rawUrl);
      row.domain = parsed.hostname;
    } else {
      row.normalizedUrl = row.rawUrl;
      row.domain = parsed?.hostname || translator(data.preferences.uiLanguage ?? language)('selection');
    }
  }
  return {
    version: 1, summaries: mergeById([], data.summaries), messages: mergeById([], data.messages),
    preferences: data.preferences, templates: mergeById([], data.templates),
    profiles: data.profiles && mergeById([], data.profiles),
    searchProviders: data.searchProviders && mergeById([], data.searchProviders),
  };
}
