import * as Popover from '@radix-ui/react-popover';
import { ArrowUp, Bot, Check, ChevronDown, FileText, Globe, LayoutGrid, Plus, ScanLine, Sparkles, Square, Upload, X } from 'lucide-react';
import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActionTooltip, AutoGrowTextarea } from '../../src/components/ui';
import { builtinSearches, isBuiltin } from '../../src/lib/search/config';
import { maxAttachmentChars, processAttachment } from '../../src/shared/attachments';
import { send } from '../../src/shared/client';
import { profileName } from '../../src/shared/profiles';
import type { ChatRequest, MessageAttachment, Mutate, PublicSettings, ThinkingOverride } from '../../src/shared/types';
import { useLanguage } from '../../src/shared/useSettings';
import { StartView, type StartProps } from './StartView';

interface ComposerProps {
  settings: PublicSettings;
  mutate: Mutate;
  tabContext?: ChatRequest['tabContext'];
  start?: StartProps;
  dock: HTMLElement | null;
  followUp: boolean;
  running: boolean;
  disabled: boolean;
  onSubmit: (request: ChatRequest) => boolean;
  onStop: () => void;
}

function Menu({ label, hint, trigger, children, align = 'start' }: {
  label: string; hint?: string; trigger: ReactElement; children: ReactNode; align?: 'start' | 'end';
}) {
  return <Popover.Root>
    <ActionTooltip label={hint || label}>
      <Popover.Trigger asChild aria-label={label}>{trigger}</Popover.Trigger>
    </ActionTooltip>
    <Popover.Portal>
      <Popover.Content className="composer-menu" aria-label={label} side="top" align={align} sideOffset={8} collisionPadding={10}>
        {children}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}

function Choice({ selected, onClick, children }: { selected?: boolean; onClick: () => void; children: ReactNode }) {
  return <Popover.Close asChild>
    <button type="button" aria-pressed={selected} onClick={onClick}>
      {children}{selected && <Check size={14} className="ml-auto" />}
    </button>
  </Popover.Close>;
}

const levels = ['off', 'auto', 'minimal', 'low', 'medium', 'high', 'xhigh'] as const;

export function Composer({ settings, mutate, tabContext, start, dock, followUp, running, disabled, onSubmit, onStop }: ComposerProps) {
  const { language, tr } = useLanguage();
  const [draft, setDraft] = useState('');
  const [thinkingOverride, setThinking] = useState<ThinkingOverride>('auto');
  const [webSearchEnabled, setWebSearch] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [pending, setPending] = useState(0);
  const { activeSearchProviderId: searchProviderId, activeTemplateId, profile } = settings;
  const engines = [
    ...settings.searchProviders.filter(p => p.hasApiKey || p.type === 'searxng'),
    ...builtinSearches.map(id => ({ id, name: tr(id) })),
  ];
  const engine = engines.find(e => e.id === searchProviderId);
  const template = settings.templates.find(t => t.id === activeTemplateId);
  const shift = settings.sendShortcut === 'shift-enter';
  const canSend = !disabled && !running && !saving && !pending && (!!draft.trim() || !!attachments.length);

  async function attach(load: () => Promise<MessageAttachment>) {
    setPending(n => n + 1);
    setError('');
    try {
      const file = await load();
      setAttachments(current => [...current, file]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('unsupportedFile'));
    } finally {
      setPending(n => n - 1);
    }
  }

  function upload(files: FileList) {
    for (const file of files) void attach(() => processAttachment(file, language));
  }

  function attachTab(capture: boolean, analyze = false) {
    if (!tabContext) return setError(tr(capture ? 'captureRestricted' : 'restricted'));
    const { tabId, url } = tabContext;
    void attach(async () => {
      if (capture) {
        const result = await send({ type: 'capture-tab', tabId, url });
        if ('error' in result) throw new Error(tr(result.errorKey));
        if (analyze) setDraft(current => current || tr('screenshotPrompt'));
        return { kind: 'image', name: tr('screenshot'), dataUrl: result.dataUrl, mimeType: 'image/jpeg' };
      }
      const result = await send({ type: 'preview', tabId, url });
      if ('error' in result) throw new Error(tr(result.errorKey));
      const page = result.page;
      if (!page.text.trim()) throw new Error(tr(page.subtitleNoticeKey ?? 'emptyContent'));
      return { kind: 'page', name: page.title || new URL(url).hostname, text: page.text.slice(0, maxAttachmentChars),
        charCount: page.charCount, truncated: page.text.length > maxAttachmentChars };
    });
  }

  async function activate(type: 'activate-profile' | 'activate-search-provider' | 'activate-template', id: string) {
    setSaving(true);
    setError('');
    const result = await mutate({ type, id });
    setSaving(false);
    if ('error' in result) setError(tr(result.errorKey));
  }

  function submit() {
    if (canSend && onSubmit({ type: 'chat', question: draft.trim(), tabContext, attachments,
      webSearchEnabled, searchProviderId, thinkingOverride })) {
      setDraft('');
      setAttachments([]);
      setError('');
    }
  }
  const composer = <>
    {!start && <p role="status" className="muted mb-1.5 flex items-center gap-1.5 px-2 text-xs" aria-label={tr('currentTab')}>
      <Globe size={13} className="shrink-0" />
      <span className="truncate" title={tabContext?.url ?? tr('restricted')}>
        {tabContext ? [new URL(tabContext.url).hostname, tabContext.title].filter(Boolean).join(' · ') : tr('restricted')}
      </span>
    </p>}
    <form className="composer" onSubmit={e => { e.preventDefault(); submit(); }}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files); }}
      onPaste={e => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          upload(e.clipboardData.files);
        }
      }}>
      <input ref={picker} hidden multiple type="file" aria-label={tr('uploadFile')} onChange={e => {
        if (e.target.files) upload(e.target.files);
        e.target.value = '';
      }} />
      {!!attachments.length && <div className="attachment-strip">
        {attachments.map((file, index) => <div className="attachment-chip" key={index}>
          {file.kind === 'image' ? <img src={file.dataUrl} alt={file.name} />
            : file.kind === 'page' ? <Globe size={16} /> : <FileText size={16} />}
          <div className="min-w-0">
            <div className="truncate" title={file.name}>{file.name}</div>
            {file.kind !== 'image' && <small>{tr('chars', file.charCount)}{file.truncated && ` · ${tr('attachmentTruncated')}`}</small>}
          </div>
          <button type="button" className="icon" aria-label={tr('removeAttachment', file.name)}
            onClick={() => setAttachments(current => current.filter((_, i) => i !== index))}><X size={14} /></button>
        </div>)}
      </div>}
      {!!pending && <p className="muted text-xs" role="status">{tr('processing')}</p>}
      {error && <p role="alert">{error}</p>}
      <AutoGrowTextarea aria-label={tr(followUp ? 'question' : 'message')} placeholder={tr(followUp ? 'ask' : 'messagePlaceholder')}
        value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && e.shiftKey === shift && !e.nativeEvent.isComposing && !e.altKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            submit();
          }
        }} />
      <div className="composer-toolbar">
        <Menu label={tr('addAttachment')} trigger={<button className="icon" type="button"><Plus size={18} /></button>}>
          <Choice onClick={() => picker.current?.click()}><Upload size={15} />{tr('uploadFile')}</Choice>
          <Choice onClick={() => attachTab(false)}><Globe size={15} />{tr('attachPage')}</Choice>
          <Choice onClick={() => attachTab(true)}><ScanLine size={15} />{tr('capturePage')}</Choice>
        </Menu>
        <div className="search-split" data-enabled={webSearchEnabled}>
          <ActionTooltip label={`${tr('webSearch')} · ${engine?.name ?? tr('needsKeyBadge')}`}>
            <button type="button" className="icon" aria-pressed={webSearchEnabled} aria-label={tr('webSearch')}
              onClick={() => setWebSearch(!webSearchEnabled)}><Globe size={17} /></button>
          </ActionTooltip>
          <Menu label={tr('searchEngine')} hint={`${tr('searchEngine')} · ${engine?.name ?? tr('needsKeyBadge')}`}
            trigger={<button className="icon chevron" type="button"><ChevronDown size={13} /></button>}>
            <h3>{tr('searchEngine')}</h3>
            {engines.map(e => <Choice key={e.id} selected={searchProviderId === e.id}
              onClick={() => void activate('activate-search-provider', e.id)}>
              {e.name}{isBuiltin(e.id) && e.id !== 'native' && <small aria-hidden>{tr('keylessBadge')}</small>}
            </Choice>)}
          </Menu>
        </div>
        <Menu label={tr('currentTemplate')} hint={`${tr('currentTemplate')} · ${template?.name}`}
          trigger={<button className="icon" type="button"><LayoutGrid size={17} /></button>}>
          <h3>{tr('currentTemplate')}</h3>
          {settings.templates.map(t => <Choice key={t.id} selected={activeTemplateId === t.id}
            onClick={() => void activate('activate-template', t.id)}>{t.name}</Choice>)}
          {start && !start.checking && tabContext && <Choice onClick={() => start.onSummary(activeTemplateId)}>
            <Sparkles size={15} />{tr('start')}
          </Choice>}
        </Menu>
        <Menu label={tr('currentModel')} align="end" hint={`${profileName(profile.name, language)} · ${tr('thinkingLevel')}: ${tr(thinkingOverride)}`}
          trigger={<button type="button" className="model-pill">
            <Bot size={16} /><span className="truncate">{profile.model}</span>
            <span className="effort">{tr(thinkingOverride)}</span><ChevronDown size={13} />
          </button>}>
          <h3>{tr('currentModel')}</h3>
          {settings.profiles.map(p => <Choice key={p.id} selected={p.id === profile.id}
            onClick={() => void activate('activate-profile', p.id)}>
            <span>{profileName(p.name, language)}</span><small aria-hidden>{p.model}</small>
          </Choice>)}
          <h3>{tr('thinkingLevel')}</h3>
          <div className="thinking-levels">
            {levels.map(level => <Choice key={level} selected={thinkingOverride === level}
              onClick={() => setThinking(level)}>{tr(level)}</Choice>)}
          </div>
        </Menu>
        <ActionTooltip label={tr(running ? 'stop' : 'send')}>
          {running ? <button key="stop" className="send-action primary" type="button" aria-label={tr('stop')}
            onClick={onStop}><Square size={14} fill="currentColor" /></button>
            : <button key="send" className="send-action primary" type="submit" aria-label={tr('send')}
              disabled={!canSend}><ArrowUp size={18} /></button>}
        </ActionTooltip>
      </div>
    </form>
    <p className="shortcut-hint">{tr(shift ? 'shiftHint' : 'enterHint')}</p>
  </>;
  if (start) return <StartView {...start} tabContext={tabContext} onCapture={() => attachTab(true, true)}>{composer}</StartView>;
  return dock && createPortal(composer, dock);
}
