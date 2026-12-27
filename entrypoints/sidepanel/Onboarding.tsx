import { ArrowRight, Check, PlugZap } from 'lucide-react';
import { useState } from 'react';
import { isBuiltin, searchPresets } from '../../src/lib/search/config';
import { completeOnboarding, send } from '../../src/shared/client';
import { formatNotice, type Notice } from '../../src/shared/i18n';
import { presetLabels, providerPresets, requiresApiKey, sameEndpoint } from '../../src/shared/profiles';
import type { Mutate, PublicProfile, ModelProfile } from '../../src/shared/types';
import { useLanguage } from '../../src/shared/useSettings';
import { needsKey } from './ModelSetup';

const engines = ['tavily', 'deepseek', 'metaso', 'volcengine', 'zhipu', 'bocha', 'keyless-ddg', 'keyless-bing'] as const;

export function Onboarding({ profile, mutate, onContinue }: {
  profile: PublicProfile; mutate: Mutate; onContinue: (pending: boolean) => void;
}) {
  const { language, tr } = useLanguage();
  const modelStep = needsKey(profile);
  const [model, setModel] = useState<ModelProfile>(() => {
    const { hasApiKey: _, ...draft } = profile;
    return { ...draft, apiKey: '' };
  });
  const [engine, setEngine] = useState<typeof engines[number]>('tavily');
  const [key, setKey] = useState('');
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState<'testing' | 'saving'>();
  const success = notice?.key === 'connected' || notice?.key === 'searchSuccess';
  const preset = providerPresets.find(p => sameEndpoint(p, model.baseUrl, model.protocol));
  const local = !requiresApiKey(model.baseUrl, model.protocol);
  const search = isBuiltin(engine) ? engine : { id: '', type: engine, name: tr(engine), ...searchPresets[engine], apiKey: key };

  function update(changes: Partial<ModelProfile>) {
    setNotice(undefined);
    setModel({ ...model, ...changes });
  }

  async function test() {
    setBusy('testing');
    setNotice(undefined);
    if (modelStep) {
      const result = await send({ type: 'test-connection', input: model });
      setNotice('error' in result ? { key: result.errorKey } : !result.ok ? result.notice
        : { key: 'connected', values: [result.latencyMs] });
    } else {
      const result = await send(typeof search === 'string'
        ? { type: 'test-search-provider', id: search } : { type: 'test-search-provider', input: search });
      setNotice('error' in result ? { key: result.errorKey } : !result.ok ? result.notice
        : { key: 'searchSuccess', values: [result.count, result.latencyMs] });
    }
    setBusy(undefined);
  }

  async function save(skip = false) {
    setBusy('saving');
    setNotice(undefined);
    if (modelStep) onContinue(true);
    const result = modelStep ? await mutate({ type: 'save-onboarding-model', input: model })
      : await completeOnboarding(mutate, skip ? undefined : search);
    setBusy(undefined);
    if ('error' in result) {
      if (modelStep) onContinue(false);
      setNotice({ key: result.errorKey });
    } else {
      if (modelStep) update({ apiKey: '' });
      else onContinue(false);
    }
  }

  return <form className="onboarding" onSubmit={e => { e.preventDefault(); void save(); }}>
    <fieldset disabled={!!busy}>
      <div className="flex items-center justify-between">
        <span className="badge">{modelStep ? 1 : 2} / 2</span>
        <button type="button" className="accent text-xs" aria-label={tr('switchLanguage')}
          onClick={() => void mutate({ type: 'set-ui-language', language: language === 'en' ? 'zh-CN' : 'en' })}>
          {language === 'en' ? 'ZH' : 'EN'}
        </button>
      </div>
      <h1>{tr(modelStep ? 'setupModel' : 'setupSearch')}</h1>
      {modelStep ? <>
        <div className="chips" role="group" aria-label={tr('providerPreset')}>
          {providerPresets.map(p => {
            const { name, label } = presetLabels(p, language);
            return <button key={p.name} type="button" aria-pressed={preset === p}
              onClick={() => update({ name, protocol: p.protocol, model: p.model, baseUrl: p.baseUrl, apiKey: '' })}>
              {label}
            </button>;
          })}
          <button type="button" aria-pressed={!preset} onClick={() => update({
            name: tr('customBadge'), protocol: 'openai-compatible', baseUrl: '', model: '', apiKey: '',
          })}>{tr('customBadge')}</button>
        </div>
        <label>{tr('baseUrl')}<input type="url" required spellCheck={false} value={model.baseUrl}
          onChange={e => update({ baseUrl: e.target.value, ...(profile.hasApiKey && { apiKey: '' }) })} /></label>
        <label>{tr('modelId')}<input required spellCheck={false} value={model.model}
          onChange={e => update({ model: e.target.value })} /></label>
      </> : <div className="chips" role="group" aria-label={tr('searchPresets')}>
        {engines.map(id => <button key={id} type="button" aria-pressed={engine === id}
          onClick={() => { setEngine(id); setKey(''); setNotice(undefined); }}>{tr(id)}</button>)}
      </div>}
      {modelStep || !isBuiltin(engine) ? <div>
        <label>{tr('apiKey')}<input type="password" autoComplete="off" spellCheck={false}
          value={modelStep ? model.apiKey : key} placeholder={tr(modelStep && local ? 'optionalKey' : 'enterKey')}
          onChange={e => {
            setNotice(undefined);
            if (modelStep) update({ apiKey: e.target.value });
            else setKey(e.target.value);
          }} /></label>
        <p className="muted mt-1 text-xs">{tr('keyWarning')}</p>
      </div> : <p className="muted text-xs">{tr('keylessNotice')}</p>}
      {notice && <p role={success ? 'status' : 'alert'} className="text-sm">{formatNotice(language, notice)}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="ghost" onClick={() => void test()}><PlugZap size={15} />
          {busy === 'testing' ? tr(modelStep ? 'testingConnection' : 'testingSearch') : tr(modelStep ? 'testConnection' : 'testSearch')}
        </button>
        <button className="primary ml-auto">{tr(modelStep ? 'saveContinue' : 'saveFinish')}
          {modelStep ? <ArrowRight size={16} /> : <Check size={16} />}</button>
      </div>
      {!modelStep && <button className="ghost" type="button" onClick={() => void save(true)}>{tr('skip')}</button>}
    </fieldset>
  </form>;
}
