import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../src/components/ui';
import type { MessageKey } from '../../src/shared/i18n';
import { useLanguage } from '../../src/shared/useSettings';
import { localizedPreset } from '../../src/shared/templates';
import type { Mutate, PromptTemplate, PublicSettings, SettingsMutation } from '../../src/shared/types';

const blank: PromptTemplate = {
  id: '', name: '', systemPrompt: '', userPromptTemplate: '{{title}}\n\n{{content}}',
  isBuiltIn: false, recommendedFor: 'any',
};

export default function Templates({ settings, mutate }: { settings: PublicSettings; mutate: Mutate }) {
  const { templates, activeTemplateId } = settings;
  const { language, tr } = useLanguage();
  const [current, setDraft] = useState(templates.find(t => t.id === activeTemplateId)!);
  const draft = localizedPreset(current, language);
  const stored = templates.find(t => t.id === draft.id);
  const dirty = !stored || draft.name !== stored.name || draft.systemPrompt !== stored.systemPrompt
    || draft.userPromptTemplate !== stored.userPromptTemplate;
  const user = useRef<HTMLTextAreaElement>(null);
  const system = useRef<HTMLTextAreaElement>(null);
  const lastFocused = useRef<'systemPrompt' | 'userPromptTemplate'>('userPromptTemplate');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey | ''>('');
  const [error, setError] = useState<MessageKey | ''>('');
  useEffect(() => {
    setError('');
    setMessage('');
  }, [language, settings.outputLanguage]);

  async function apply(request: SettingsMutation) {
    setError('');
    setMessage('');
    setBusy(true);
    const result = await mutate(request);
    setBusy(false);
    if ('error' in result) return setError(result.errorKey);
    const selected = result.templates.find(t => t.id === draft.id);
    if (selected) setDraft(selected);
    else select(!draft.id && request.type === 'save-template' ? result.templates.at(-1)! : result.templates[0]!);
    setMessage(request.type === 'save-template' ? 'templateSaved' : request.type === 'reset-templates' ? 'templatesReset' : 'templateDeleted');
  }

  function edit(next: PromptTemplate) {
    setDraft(next);
    setMessage('');
    setError('');
  }

  function select(next: PromptTemplate) {
    lastFocused.current = 'userPromptTemplate';
    edit(next);
  }

  function insert(variable: string) {
    const key = lastFocused.current;
    const field = key === 'systemPrompt' ? system.current! : user.current!;
    field.setRangeText(variable, field.selectionStart, field.selectionEnd, 'end');
    edit({ ...draft, [key]: field.value });
    field.focus();
  }

  return (
    <fieldset disabled={busy}>
      <div className="section-heading">
        <h2>{tr('templatesSection')}</h2>
        <button className="ghost" onClick={() => select(blank)}><Plus size={16} />{tr('addTemplate')}</button>
      </div>
      <div className="item-list" role="group" aria-label={tr('editTemplate')}>
        {templates.map(t => <button key={t.id} aria-pressed={draft.id === t.id} onClick={() => { if (draft.id !== t.id) select(t); }}>
          <span className="item-name">{t.name}</span>{' '}
          <span className={t.isBuiltIn ? 'badge neutral' : 'badge'}>{tr(t.isBuiltIn ? 'builtInBadge' : 'customBadge')}</span>
        </button>)}
      </div>
      <form className="prompt-editor settings-group" onSubmit={e => { e.preventDefault(); void apply({ type: 'save-template', input: draft }); }}>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">{tr('templateName')}
            <input required value={draft.name} onChange={e => edit({ ...draft, name: e.target.value })} />
          </label>
          {stored && !stored.isBuiltIn && <ConfirmDialog title={tr('deleteTemplateTitle')}
            description={tr('deleteTemplateDescription', stored.name)} cancelLabel={tr('cancel')} confirmLabel={tr('confirmDelete')}
            trigger={<button type="button" className="icon delete-item" title={tr('deleteTemplate')} aria-label={tr('deleteTemplate')}><Trash2 size={16} /></button>}
            onConfirm={() => void apply({ type: 'delete-template', id: draft.id })} />}
        </div>
        <label>{tr('systemPrompt')}<textarea ref={system} rows={5} required value={draft.systemPrompt}
          onFocus={() => { lastFocused.current = 'systemPrompt'; }}
          onChange={e => edit({ ...draft, systemPrompt: e.target.value })} /></label>
        <label>{tr('userPrompt')}<textarea ref={user} rows={5} required value={draft.userPromptTemplate}
          onFocus={() => { lastFocused.current = 'userPromptTemplate'; }}
          onChange={e => edit({ ...draft, userPromptTemplate: e.target.value })} /></label>
        <div className="chips" role="group" aria-label={tr('templateVariables')}>
          {['{{title}}', '{{url}}', '{{sourceType}}', '{{content}}', '{{language}}'].map(variable =>
            <button key={variable} type="button" title={tr('insertVariable', variable)} onClick={() => insert(variable)}>{variable}</button>)}
        </div>
        <div className="save-row">
          <button className="primary" type="submit"><Save size={16} />{tr('saveTemplate')}</button>
          {dirty && <span className="badge warning">{tr('unsavedChanges')}</span>}
          <button type="button" className="ghost" onClick={() => void apply({ type: 'reset-templates' })}>
            <RotateCcw size={16} />{tr('resetTemplates')}
          </button>
          {message && <p role="status" className="accent">{tr(message)}</p>}
        </div>
        {error && <p role="alert">{tr(error)}</p>}
      </form>
    </fieldset>
  );
}
