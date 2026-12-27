import { browser } from 'wxt/browser';
import { isBuiltin, publicSearchProvider, resolveSearchProvider } from '../lib/search/config';
import { mergeById, validSettings } from './backup';
import { defaultProtocol, newProfile, profileName, publicView, requiresApiKey, resolveProfile } from './profiles';
import { localizedPreset, presetsFor } from './templates';
import { isUiLanguage, localizedError, translator, type MessageKey } from './i18n';
import { isThemeMode } from './theme';
import type { ModelProfile, ProfileInput, PublicSettings, SearchProviderConfig, SettingsRequest, SettingsResponse, ThemeMode } from './types';

function defaults(language: PublicSettings['uiLanguage']): ModelProfile {
  return { ...newProfile(defaultProtocol, language), id: 'default', apiKey: '' };
}

interface Settings extends Omit<PublicSettings, 'profile' | 'profiles' | 'searchProviders'> {
  profiles: ModelProfile[];
  searchProviders: SearchProviderConfig[];
}

function available(providers: SearchProviderConfig[], id: string) {
  return isBuiltin(id) || providers.some(p => p.id === id);
}

export async function readUiLanguage() {
  const { uiLanguage } = await browser.storage.local.get('uiLanguage');
  return isUiLanguage(uiLanguage) ? uiLanguage : 'zh-CN';
}

// Only the service worker imports this module. Write the new list before removing the legacy key.
async function load(readOnly = false): Promise<Settings> {
  const stored = await browser.storage.local.get<Partial<Settings> & { profile?: ModelProfile }>(
    ['profile', 'profiles', 'activeProfileId', 'templates', 'activeTemplateId', 'outputLanguage', 'theme', 'uiLanguage',
      'searchProviders', 'activeSearchProviderId', 'sendShortcut', 'onboardingCompleted'],
  );
  const uiLanguage = isUiLanguage(stored.uiLanguage) ? stored.uiLanguage : 'zh-CN';
  const profiles = stored.profiles?.length ? stored.profiles : [stored.profile ?? defaults(uiLanguage)];
  const activeProfileId = profiles.find(p => p.id === stored.activeProfileId)?.id ?? profiles[0]!.id;
  const templates = stored.templates?.length
    ? stored.templates.map(t => localizedPreset(t, uiLanguage)) : [...presetsFor(uiLanguage)];
  const activeTemplateId = templates.find(t => t.id === stored.activeTemplateId)?.id ?? templates[0]!.id;
  const theme: ThemeMode = isThemeMode(stored.theme) ? stored.theme : 'system';
  const searchProviders = stored.searchProviders ?? [];
  const activeSearchProviderId = stored.activeSearchProviderId && available(searchProviders, stored.activeSearchProviderId)
    ? stored.activeSearchProviderId : 'native';
  const active = profiles.find(p => p.id === activeProfileId)!;
  const onboardingCompleted = typeof stored.onboardingCompleted === 'boolean' ? stored.onboardingCompleted
    : !!active.apiKey || !requiresApiKey(active.baseUrl, active.protocol);
  const state: Settings = {
    profiles, activeProfileId, templates, activeTemplateId, uiLanguage,
    searchProviders, activeSearchProviderId, onboardingCompleted,
    sendShortcut: stored.sendShortcut === 'shift-enter' ? 'shift-enter' : 'enter',
    outputLanguage: stored.outputLanguage || '简体中文', theme,
  };
  if (readOnly) return state;
  if (!stored.outputLanguage || !stored.profiles?.length || stored.activeProfileId !== activeProfileId ||
    !stored.searchProviders || stored.activeSearchProviderId !== activeSearchProviderId ||
    stored.sendShortcut !== state.sendShortcut || stored.onboardingCompleted !== onboardingCompleted ||
    !stored.templates?.length || stored.activeTemplateId !== activeTemplateId || stored.theme !== theme ||
    stored.uiLanguage !== uiLanguage || templates.some((t, i) => t.name !== stored.templates?.[i]?.name)) {
    await browser.storage.local.set(state);
  }
  if (stored.profile) await browser.storage.local.remove('profile');
  return state;
}

export async function readDraftProfile(id?: string) {
  if (id === '') return;
  await pending;
  const state = await load(true);
  return state.profiles.find(p => p.id === (id ?? state.activeProfileId));
}

export async function readSearchProvider(id: string) {
  if (!id) return;
  await pending;
  return (await load(true)).searchProviders.find(p => p.id === id);
}

export async function readSelection(profileId?: string, templateId?: string) {
  await pending;
  const state = await load();
  return {
    profile: state.profiles.find(p => p.id === (profileId ?? state.activeProfileId)),
    template: state.templates.find(t => t.id === (templateId ?? state.activeTemplateId)),
    outputLanguage: state.outputLanguage,
    uiLanguage: state.uiLanguage,
    searchProviders: state.searchProviders,
    activeSearchProviderId: state.activeSearchProviderId,
  };
}

export async function exportProfiles() {
  await pending;
  const { profiles, searchProviders } = await load();
  return { profiles: profiles.filter(p => p.apiKey || !requiresApiKey(p.baseUrl, p.protocol)), searchProviders };
}

function saveProfile(state: Settings, input: ProfileInput): MessageKey | undefined {
  const id = input.id ?? state.activeProfileId;
  const current = id ? state.profiles.find(p => p.id === id) : undefined;
  if (id && !current) return 'modelDeleted';
  const profile = resolveProfile(input, current);
  if (typeof profile === 'string') return profile;
  if (current) state.profiles = state.profiles.map(p => p.id === id ? profile : p);
  else state.profiles.push({ ...profile, id: crypto.randomUUID() });
}

// Serialize read-modify-write across options and panel messages.
let pending = Promise.resolve();
export function settings(request: SettingsRequest): Promise<SettingsResponse> {
  const result = pending.then(() => update(request));
  pending = result.then(() => {}, () => {});
  return result;
}

async function update(request: SettingsRequest): Promise<SettingsResponse> {
  const state = await load();
  const previousSearchProviders = state.searchProviders;
  const fail = (key: MessageKey) => localizedError(key, state.uiLanguage);
  if (request.type === 'get-profile') return publicSettings(state);
  if (request.type === 'restore-settings') {
    if (!validSettings(request.input)) return fail('invalidSettings');
    const { templates, profiles, preferences, searchProviders } = request.input;
    state.templates = mergeById(state.templates, templates);
    if (profiles) {
      // Never attach an existing secret to an imported server address.
      const imported = profiles.map(p => resolveProfile(p)).filter(p => typeof p !== 'string');
      state.profiles = mergeById(state.profiles, imported.filter(p =>
        p.apiKey || !state.profiles.some(current => current.id === p.id && current.apiKey)));
    }
    if (searchProviders) {
      const imported = searchProviders.map(p => resolveSearchProvider({ ...p, apiKey: p.apiKey ?? '' }, undefined, true))
        .filter(p => typeof p !== 'string');
      state.searchProviders = mergeById(state.searchProviders, imported.filter(p =>
        p.apiKey || !state.searchProviders.some(current => current.id === p.id && current.apiKey)));
    }
    if (preferences.activeSearchProviderId && available(state.searchProviders, preferences.activeSearchProviderId)) {
      state.activeSearchProviderId = preferences.activeSearchProviderId;
    }
    if (preferences.sendShortcut) state.sendShortcut = preferences.sendShortcut;
    if (state.profiles.some(p => p.id === preferences.activeProfileId)) state.activeProfileId = preferences.activeProfileId;
    if (state.templates.some(t => t.id === preferences.activeTemplateId)) state.activeTemplateId = preferences.activeTemplateId;
    state.outputLanguage = preferences.outputLanguage;
    if (preferences.uiLanguage) state.uiLanguage = preferences.uiLanguage;
    state.templates = state.templates.map(t => localizedPreset(t, state.uiLanguage));
    if (isThemeMode(preferences.theme)) state.theme = preferences.theme;
  } else if (request.type === 'complete-onboarding') {
    if (state.onboardingCompleted) return publicSettings(state);
    const profile = state.profiles.find(p => p.id === state.activeProfileId)!;
    if (!profile.apiKey && requiresApiKey(profile.baseUrl, profile.protocol)) return fail('invalidKey');
    const { search } = request;
    if (typeof search === 'string') {
      if (!isBuiltin(search)) return fail('invalidSearchProvider');
      state.activeSearchProviderId = search;
    } else if (search) {
      const provider = resolveSearchProvider(search);
      if (typeof provider === 'string') return fail(provider);
      state.activeSearchProviderId = crypto.randomUUID();
      state.searchProviders = [...state.searchProviders, { ...provider, id: state.activeSearchProviderId }];
    }
    state.onboardingCompleted = true;
  } else if (request.type === 'save-onboarding-model' || request.type === 'save-profile') {
    if (request.type === 'save-onboarding-model') {
      const active = state.profiles.find(p => p.id === state.activeProfileId)!;
      if (state.onboardingCompleted || request.input.id !== active.id || active.apiKey ||
        !requiresApiKey(active.baseUrl, active.protocol)) return fail('chooseModel');
    }
    const error = saveProfile(state, request.input);
    if (error) return fail(error);
  } else if (request.type === 'save-search-provider') {
    const { id } = request.input;
    const existing = state.searchProviders.find(p => p.id === id);
    if (id && !existing) return fail('searchProviderDeleted');
    const provider = resolveSearchProvider(request.input, existing);
    if (typeof provider === 'string') return fail(provider);
    state.searchProviders = mergeById(state.searchProviders, [{ ...provider, id: id || crypto.randomUUID() }]);
  } else if (request.type === 'activate-search-provider') {
    if (!available(state.searchProviders, request.id)) return fail('searchProviderDeleted');
    state.activeSearchProviderId = request.id;
  } else if (request.type === 'delete-search-provider') {
    if (!state.searchProviders.some(p => p.id === request.id)) return fail('searchProviderDeleted');
    state.searchProviders = state.searchProviders.filter(p => p.id !== request.id);
    if (state.activeSearchProviderId === request.id) state.activeSearchProviderId = 'native';
  } else if (request.type === 'set-send-shortcut') {
    if (request.sendShortcut !== 'enter' && request.sendShortcut !== 'shift-enter') return fail('invalidShortcut');
    state.sendShortcut = request.sendShortcut;
  } else if (request.type === 'set-language') {
    state.outputLanguage = request.language;
  } else if (request.type === 'set-ui-language') {
    if (!isUiLanguage(request.language)) return fail('invalidLanguage');
    state.uiLanguage = request.language;
    state.templates = state.templates.map(t => localizedPreset(t, state.uiLanguage));
  } else if (request.type === 'set-theme') {
    if (!isThemeMode(request.theme)) return fail('invalidTheme');
    state.theme = request.theme;
  } else if (request.type === 'activate-template') {
    if (!state.templates.some(t => t.id === request.id)) return fail('reselect');
    state.activeTemplateId = request.id;
  } else if (request.type === 'save-template') {
    const { id, name, systemPrompt, userPromptTemplate } = request.input;
    const current = state.templates.find(t => t.id === id);
    if (id && !current) return fail('refreshTemplate');
    if (!name.trim() || !systemPrompt.trim() || !userPromptTemplate.trim()) return fail('incompleteTemplate');
    const template = {
      id: id || crypto.randomUUID(), name: name.trim(), systemPrompt, userPromptTemplate,
      recommendedFor: current?.recommendedFor ?? 'any', isBuiltIn: current?.isBuiltIn ?? false,
    };
    if (current) state.templates = state.templates.map(t => t.id === id ? template : t);
    else state.templates.push(template);
  } else if (request.type === 'delete-template') {
    state.templates = state.templates.filter(t => t.isBuiltIn || t.id !== request.id);
    if (request.id === state.activeTemplateId) state.activeTemplateId = state.templates[0]!.id;
  } else if (request.type === 'reset-templates') {
    state.templates = [...presetsFor(state.uiLanguage), ...state.templates.filter(t => !t.isBuiltIn)];
  } else {
    const current = state.profiles.find(p => p.id === request.id);
    if (!current) return fail('modelDeleted');
    if (request.type === 'activate-profile') state.activeProfileId = current.id;
    if (request.type === 'copy-profile') {
      const name = `${profileName(current.name, state.uiLanguage)} ${translator(state.uiLanguage)('copySuffix')}`;
      state.profiles.push({ ...current, id: crypto.randomUUID(), name });
    }
    if (request.type === 'delete-profile') {
      state.profiles = state.profiles.filter(p => p.id !== current.id);
      if (!state.profiles.length) state.profiles.push(defaults(state.uiLanguage));
      if (state.activeProfileId === current.id) state.activeProfileId = state.profiles[0]!.id;
    }
  }
  const { searchProviders, ...rest } = state;
  await browser.storage.local.set(searchProviders === previousSearchProviders ? rest : state);
  return publicSettings(state);
}

function publicSettings({ profiles, activeProfileId, searchProviders, ...preferences }: Settings): PublicSettings {
  const list = profiles.map(publicView);
  return {
    profiles: list, activeProfileId, profile: list.find(p => p.id === activeProfileId)!,
    searchProviders: searchProviders.map(publicSearchProvider), ...preferences,
  };
}
