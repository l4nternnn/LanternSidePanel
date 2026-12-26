import { Check, Copy, Eye, EyeOff, KeyRound, Monitor, PlugZap, Plus, Save, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog, SelectField } from '../../src/components/ui';
import { send } from '../../src/shared/client';
import { newProfile, profileName, protocols, providerPresets, requiresApiKey, sameEndpoint } from '../../src/shared/profiles';
import { formatNotice, translator, type MessageKey, type Notice } from '../../src/shared/i18n';
import { useLanguage } from '../../src/shared/useSettings';
import type { ModelProfile, Mutate, PublicProfile, PublicSettings, SettingsMutation, UiLanguage } from '../../src/shared/types';

function blank(language: UiLanguage): PublicProfile {
  return { ...newProfile('openai-compatible', language), id: '', hasApiKey: false };
}

function draftName({ name, protocol }: PublicProfile, language: UiLanguage) {
  const label = protocols[protocol].label;
  return name === translator(language === 'en' ? 'zh-CN' : 'en')(label) ? translator(language)(label) : name;
}

function profileInput(draft: PublicProfile, apiKey: string): ModelProfile {
  const { id, protocol, name, baseUrl, model, maxContextChars } = draft;
  return {
    id, protocol, name, baseUrl, model, apiKey, maxContextChars,
    ...(protocol === 'openai-compatible'
      ? { includeUsage: draft.includeUsage ?? true, omitSamplingParams: draft.omitSamplingParams ?? true }
      : { thinkingEnabled: draft.thinkingEnabled ?? false, ...(protocol === 'anthropic'
        ? { thinkingBudget: draft.thinkingBudget ?? 2048 } : { thinkingLevel: draft.thinkingLevel }) }),
  };
}

export default function Profiles({ settings, mutate }: { settings: PublicSettings; mutate: Mutate }) {
  const { language, tr } = useLanguage();
  const [draft, setDraft] = useState(() => ({ ...settings.profile, name: draftName(settings.profile, language), apiKey: '' }));
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [probe, setProbe] = useState<Notice>();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<MessageKey | ''>('');
  const { id, protocol, name } = draft;

  useEffect(() => {
    setDraft(current => ({ ...current, name: draftName(current, language) }));
    setError('');
    setProbe(undefined);
  }, [language]);

  function select(profile: PublicProfile) {
    setProbe(undefined);
    setDraft({ ...profile, name: draftName(profile, language), apiKey: '' });
    setVisible(false);
    setError('');
    setSaved(false);
  }

  async function apply(request: SettingsMutation) {
    setProbe(undefined);
    setError('');
    setSaved(false);
    setSaving(true);
    const result = await mutate(request);
    setSaving(false);
    if ('error' in result) return setError(result.errorKey);
    if (request.type === 'activate-profile') return;
    const added = request.type === 'copy-profile' || !id;
    select(added ? result.profiles.at(-1)! : result.profiles.find(p => p.id === id) ?? result.profile);
    setSaved(request.type === 'save-profile');
  }

  function edit(fields: Partial<ModelProfile>) {
    setProbe(undefined);
    setDraft({ ...draft, ...fields });
    setError('');
    setSaved(false);
  }

  const input = profileInput(draft, draft.apiKey);
  async function testDraft() {
    setTesting(true);
    setProbe(undefined);
    setError('');
    setSaved(false);
    const result = await send({ type: 'test-connection', input });
    setTesting(false);
    if ('error' in result) return setError(result.errorKey);
    setProbe(result.ok ? { key: 'connected', values: [result.latencyMs] } : result.notice);
  }

  const toggle = visible ? tr('hideKey') : tr('showKey');
  const keyRequired = requiresApiKey(draft.baseUrl, protocol);
  const stored = settings.profiles.find(p => p.id === id);
  const keepKey = stored?.hasApiKey && sameEndpoint(stored, draft.baseUrl, protocol);
  const baseline = stored && profileInput({ ...stored, name: draftName(stored, language) }, '');
  const dirty = !baseline || (Object.keys(input) as (keyof ModelProfile)[]).some(key => input[key] !== baseline[key]);
  const initial = !dirty && id === 'default' && !stored?.hasApiKey
    && sameEndpoint(draft, protocols['openai-compatible'].baseUrl, 'openai-compatible');
  return (
    <fieldset disabled={saving || testing}>
      <div className="section-heading">
        <h2 className="mr-auto">{tr('modelsSection')}</h2>
        <div className="flex flex-wrap items-center gap-1">
          {id && id !== settings.activeProfileId && <button className="ghost mr-1" onClick={() => void apply({ type: 'activate-profile', id })}>
            <Star size={15} />{tr('makeDefault')}
          </button>}
          <button className="icon" title={tr('copyProfile')} aria-label={tr('copyProfile')} disabled={!id}
            onClick={() => void apply({ type: 'copy-profile', id })}><Copy size={16} /></button>
          <ConfirmDialog title={tr('deleteProfileTitle')} description={tr('deleteProfileDescription', stored ? profileName(stored.name, language) : name)}
            cancelLabel={tr('cancel')} confirmLabel={tr('confirmDelete')} onConfirm={() => void apply({ type: 'delete-profile', id })}
            trigger={<button className="icon delete-item" title={tr('deleteProfile')} aria-label={tr('deleteProfile')} disabled={!id}><Trash2 size={16} /></button>} />
          <button className="ghost ml-1" onClick={() => select(blank(language))}><Plus size={16} />{tr('addProfile')}</button>
        </div>
      </div>
      <div className="item-list" role="group" aria-label={tr('editProfile')}>
        {settings.profiles.map(p => {
          const local = !requiresApiKey(p.baseUrl, p.protocol);
          const status = p.hasApiKey ? 'keySavedBadge' : local ? 'localBadge' : 'needsKeyBadge';
          return <button key={p.id} aria-pressed={p.id === id} onClick={() => { if (p.id !== id) select(p); }}>
            <span className="item-name">{profileName(p.name, language)}</span>{' '}
            {p.id === settings.activeProfileId && <span className="default-star" title={tr('defaultModel')}>
              <Star size={15} fill="currentColor" /><span className="sr-only">{tr('defaultModel')}</span>
            </span>}
            <span className="item-meta">
              <span className="badge neutral">{tr(protocols[p.protocol].label)}</span>{' '}
              <span className={`badge ${status === 'needsKeyBadge' ? 'warning' : ''}`}>
                {local && !p.hasApiKey ? <Monitor size={12} /> : <KeyRound size={12} />}{tr(status)}
              </span>
            </span>
          </button>;
        })}
      </div>
      <section className="settings-group">
        <h3>{tr('providerPreset')}{!id && <span className="badge ml-2">{tr('newModel')}</span>}</h3>
        <div className="chips" role="group" aria-label={tr('providerPreset')}>
          {providerPresets.map(preset => {
            const label = preset.name === 'Ollama' ? tr('ollamaLocal') : preset.name;
            return <button key={preset.name} title={tr('applyPreset', label)}
              onClick={() => select({ ...blank(language), ...preset, id: initial ? id : '' })}>{label}</button>;
          })}
        </div>
      </section>
      <form onSubmit={event => {
        event.preventDefault();
        void apply({ type: 'save-profile', input });
      }}>
        <section className="settings-group">
          <h3>{tr('identityProtocol')}</h3>
          <div className="field-pair">
            <label>{tr('modelName')}<input name="name" value={draft.name}
              onChange={e => edit({ name: e.target.value })} required /></label>
            <div>
              <label htmlFor="protocol">{tr('protocol')}</label>
              <SelectField id="protocol" value={protocol} options={Object.entries(protocols).map(([value, p]) => ({ value, label: tr(p.label) }))}
                onValueChange={value => {
                  const next = newProfile(value as ModelProfile['protocol'], language);
                  select({ ...draft, ...next, name: name === tr(protocols[protocol].label) ? next.name : name });
                }} />
            </div>
          </div>
        </section>
        <section className="settings-group">
          <h3>{tr('endpointAuth')}</h3>
          <div className="field-pair">
            <label>{tr('baseUrl')}<input type="url" name="baseUrl" value={draft.baseUrl}
              onChange={e => edit({ baseUrl: e.target.value })} required spellCheck={false} /></label>
            <div>
              <label htmlFor="api-key">{tr('apiKey')}</label>
              <div className="relative">
                <input id="api-key" name="apiKey" type={visible ? 'text' : 'password'} autoComplete="off"
                  value={draft.apiKey} onChange={e => edit({ apiKey: e.target.value })}
                  spellCheck={false} required={keyRequired && !keepKey}
                  onInvalid={() => { if (stored?.hasApiKey && !keepKey) setError('reenterKey'); }}
                  placeholder={keepKey ? tr('keySaved') : keyRequired ? tr('enterKey') : tr('optionalKey')} />
                <button className="icon absolute top-1 right-1" type="button" title={toggle}
                  aria-label={toggle} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <p className="muted mt-1.5 text-xs">{tr('keyWarning')}</p>
            </div>
          </div>
        </section>
        <section className="settings-group">
          <h3>{tr('modelContext')}</h3>
          <div className="field-pair">
            <label>{tr('modelId')}<input name="model" value={draft.model} onChange={e => edit({ model: e.target.value })}
              list="models" required spellCheck={false} /></label>
            <datalist id="models">{protocols[protocol].models.map(model => <option key={model} value={model} />)}</datalist>
            <label>{tr('maxContext')}<input name="maxContextChars" type="number" min="1" value={draft.maxContextChars || ''}
              onChange={e => edit({ maxContextChars: Number(e.target.value) })} required /></label>
          </div>
        </section>
        <section className="settings-group">
          <h3>{tr('protocolOptions')}</h3>
          <div className="field-pair items-center">
            {protocol === 'openai-compatible' ? <>
              <label><input type="checkbox" name="includeUsage" checked={draft.includeUsage ?? true}
                onChange={e => edit({ includeUsage: e.target.checked })} />{tr('includeUsage')}</label>
              <label><input type="checkbox" name="omitSamplingParams" checked={draft.omitSamplingParams ?? true}
                onChange={e => edit({ omitSamplingParams: e.target.checked })} />{tr('omitSampling')}</label>
            </> : <>
              <label><input type="checkbox" name="thinkingEnabled" checked={draft.thinkingEnabled ?? false}
                onChange={e => edit({ thinkingEnabled: e.target.checked })} />{tr('enableThinking')}</label>
              {protocol === 'anthropic'
                ? <label>{tr('thinkingBudget')}<input name="thinkingBudget" type="number" min="1024" value={(draft.thinkingBudget ?? 2048) || ''}
                  onChange={e => edit({ thinkingBudget: Number(e.target.value) })} required /></label>
                : <div>
                  <label htmlFor="thinking-level">{tr('thinkingLevel')}</label>
                  <SelectField id="thinking-level" value={draft.thinkingLevel ?? 'modelDefault'}
                    options={(['modelDefault', 'minimal', 'low', 'medium', 'high', 'xhigh'] as const).map(value => ({ value, label: tr(value) }))}
                    onValueChange={value => edit({ thinkingLevel: value === 'modelDefault' ? undefined : value as ModelProfile['thinkingLevel'] })} />
                </div>}
            </>}
          </div>
        </section>
        <div className="save-row">
          <button className="primary" type="submit"><Save size={16} />{tr('saveSettings')}</button>
          {dirty && <span className="badge warning">{tr('unsavedChanges')}</span>}
          <button className="ghost" type="button" onClick={() => void testDraft()}>
            <PlugZap size={16} />{tr(testing ? 'testingConnection' : 'testConnection')}
          </button>
          {saved && <span role="status" className="accent flex items-center gap-1"><Check size={16} />{tr('settingsSaved')}</span>}
        </div>
      </form>
      {probe && <p role={probe.key === 'connected' ? 'status' : 'alert'} className="mt-2 text-sm">
        {formatNotice(language, probe)}
      </p>}
      {error && <p role="alert">{tr(error)}</p>}
    </fieldset>
  );
}
