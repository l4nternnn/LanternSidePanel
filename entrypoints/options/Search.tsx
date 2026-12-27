import { Check, KeyRound, PlugZap, Save, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog, SelectField } from '../../src/components/ui';
import { builtinSearches, isBuiltin, sameSearchEndpoint, searchPresets } from '../../src/lib/search/config';
import { send } from '../../src/shared/client';
import { formatNotice, type Notice } from '../../src/shared/i18n';
import type {
  BuiltinSearch, Mutate, PublicSearchProvider, PublicSettings, SearchApi, SearchProviderConfig, SettingsMutation,
} from '../../src/shared/types';
import { useLanguage } from '../../src/shared/useSettings';

type Draft = BuiltinSearch | SearchProviderConfig;

function draftFor(settings: PublicSettings, id: string): Draft {
  if (isBuiltin(id)) return id;
  const saved = settings.searchProviders.find(p => p.id === id);
  if (!saved) return 'native';
  const { hasApiKey: _, ...provider } = saved;
  return { ...provider, apiKey: '' };
}

export default function Search({ settings, mutate }: { settings: PublicSettings; mutate: Mutate }) {
  const { language, tr } = useLanguage();
  const [draft, setDraft] = useState(() => draftFor(settings, settings.activeSearchProviderId));
  const [busy, setBusy] = useState<'saving' | 'testing'>();
  const [notice, setNotice] = useState<Notice>();
  const id = typeof draft === 'string' ? draft : draft.id;
  const stored = settings.searchProviders.find(p => p.id === id);
  const keepKey = stored?.hasApiKey && typeof draft !== 'string' && sameSearchEndpoint(stored, draft);
  const success = notice?.key === 'searchSuccess' || notice?.key === 'settingsSaved';

  function select(next: Draft) {
    setDraft(next);
    setNotice(undefined);
  }

  async function apply(request: SettingsMutation) {
    setBusy('saving');
    setNotice(undefined);
    const result = await mutate(request);
    setBusy(undefined);
    if ('error' in result) return setNotice({ key: result.errorKey });
    if (request.type === 'delete-search-provider') select(draftFor(result, result.activeSearchProviderId));
    if (request.type === 'save-search-provider') {
      select(draftFor(result, id || result.searchProviders.at(-1)!.id));
      setNotice({ key: 'settingsSaved' });
    }
  }

  async function testDraft() {
    setBusy('testing');
    setNotice(undefined);
    const result = await send(typeof draft === 'string'
      ? { type: 'test-search-provider', id: draft } : { type: 'test-search-provider', input: draft });
    setBusy(undefined);
    setNotice('error' in result ? { key: result.errorKey }
      : result.ok ? { key: 'searchSuccess', values: [result.count, result.latencyMs] } : result.notice);
  }

  function item(entry: BuiltinSearch | PublicSearchProvider) {
    const saved = typeof entry === 'string' ? undefined : entry;
    const type = typeof entry === 'string' ? entry : entry.type;
    const value = saved?.id ?? type;
    const status = type === 'native' ? 'nativeBadge' : saved?.hasApiKey ? 'keySavedBadge'
      : !saved || type === 'searxng' ? 'keylessBadge' : 'needsKeyBadge';
    return <button key={value} aria-pressed={value === id} onClick={() => {
      if (value !== id) select(draftFor(settings, value));
    }}>
      <span className="item-name">{saved?.name ?? tr(type)}</span>
      {settings.activeSearchProviderId === value && <span className="default-star" title={tr('defaultSearch')}>
        <Star size={15} fill="currentColor" /><span className="sr-only">{tr('defaultSearch')}</span>
      </span>}
      <span className="item-meta">
        {saved && <span className="badge neutral">{tr(type)}</span>}
        <span className={`badge ${status === 'needsKeyBadge' ? 'warning' : ''}`}>
          {saved?.hasApiKey && <KeyRound size={12} />}{tr(status)}
        </span>
      </span>
    </button>;
  }

  return <fieldset disabled={!!busy}>
    <div className="section-heading">
      <h2 className="mr-auto">{tr('webSearch')}</h2>
      {id && id !== settings.activeSearchProviderId &&
        <button className="ghost" onClick={() => void apply({ type: 'activate-search-provider', id })}>
          <Star size={15} />{tr('makeDefault')}
        </button>}
      {stored && <ConfirmDialog title={tr('deleteSearchTitle')} description={tr('deleteSearchDescription', stored.name)}
        cancelLabel={tr('cancel')} confirmLabel={tr('confirmDelete')} onConfirm={() => void apply({ type: 'delete-search-provider', id })}
        trigger={<button className="icon delete-item" title={tr('deleteSearch')} aria-label={tr('deleteSearch')}><Trash2 size={16} /></button>} />}
    </div>
    <div className="item-list" role="group" aria-label={tr('searchProviders')}>
      {builtinSearches.map(item)}
      {settings.searchProviders.map(item)}
    </div>
    <section className="settings-group">
      <h3>{tr('searchPresets')}</h3>
      <div className="chips" role="group" aria-label={tr('searchPresets')}>
        {(Object.keys(searchPresets) as SearchApi[]).map(type =>
          <button key={type} title={tr('applyPreset', tr(type))} onClick={() => select({
            id: '', type, name: tr(type), ...searchPresets[type], apiKey: '',
          })}>{tr(type)}</button>)}
      </div>
    </section>
    {typeof draft === 'string'
      ? <p className="muted mt-4 text-sm">{tr(draft === 'native' ? 'nativeSearchNotice' : 'keylessNotice')}</p>
      : <form id="search-form" className="settings-group" onSubmit={event => {
        event.preventDefault();
        void apply({ type: 'save-search-provider', input: draft });
      }}>
        <h3>{tr(draft.type)}</h3>
        <div className="field-pair">
          <label>{tr('searchName')}<input value={draft.name} required
            onChange={e => select({ ...draft, name: e.target.value })} /></label>
          <label>{tr('baseUrl')}<input type="url" value={draft.baseUrl} required spellCheck={false}
            onChange={e => select({ ...draft, baseUrl: e.target.value })} /></label>
        </div>
        <div className="field-pair">
          <label>{tr('apiKey')}<input type="password" autoComplete="off" spellCheck={false}
            placeholder={tr(keepKey ? 'keySaved' : draft.type === 'searxng' ? 'optionalAuth' : 'enterKey')}
            value={draft.apiKey} onChange={e => select({ ...draft, apiKey: e.target.value })} /></label>
          {draft.type === 'searxng' && <label>{tr('authHeader')}
            <input value={draft.authHeader ?? 'Authorization'} spellCheck={false}
              onChange={e => select({ ...draft, authHeader: e.target.value })} /></label>}
          {draft.type === 'zhipu' && <div>
            <label htmlFor="search-engine">{tr('searchEngine')}</label>
            <SelectField id="search-engine" value={draft.searchEngine ?? 'search_std'}
              options={['search_std', 'search_pro', 'search_pro_sogou', 'search_pro_quark'].map(value => ({ value, label: value }))}
              onValueChange={searchEngine => select({ ...draft, searchEngine })} />
          </div>}
        </div>
        <p className="muted text-xs">{tr('keyWarning')}</p>
      </form>}
    {draft !== 'native' && <div className="save-row">
      {typeof draft !== 'string' && <button className="primary" form="search-form" type="submit">
        <Save size={16} />{tr('saveSettings')}
      </button>}
      <button className="ghost" onClick={() => void testDraft()}>
        <PlugZap size={16} />{tr(busy === 'testing' ? 'testingSearch' : 'testSearch')}
      </button>
    </div>}
    {notice && <p role={success ? 'status' : 'alert'} className="mt-2 flex items-center gap-1 text-sm">
      {success && <Check size={16} className="accent" />}{formatNotice(language, notice)}
    </p>}
  </fieldset>;
}
