import { ArrowLeft, FileText, History, Monitor, Moon, Settings, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { browser, type Browser } from 'wxt/browser';
import { ActionTooltip, PillSelect } from '../../src/components/ui';
import { Language, useSettings } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import { profileName } from '../../src/shared/profiles';
import { findPage } from '../../src/shared/history';
import type { PendingSelection, SelectionMessage, SummaryRecord, ThemeMode } from '../../src/shared/types';
import { HistoryView } from './HistoryView';
import { ReadingViewport } from './ReadingViewport';
import { SelectionSummary } from './SelectionSummary';
import { PageCard, Summary } from './Summary';

const THEME_ORDER: ThemeMode[] = ['system', 'light', 'dark'];

export default function Panel() {
  const [tab, setTab] = useState<Browser.tabs.Tab | null>();
  const [cached, setCached] = useState<SummaryRecord>();
  const [selection, setSelection] = useState<PendingSelection>();
  const [history, setHistory] = useState(false);
  const [cacheError, setCacheError] = useState<MessageKey | ''>('');
  const { settings, setSettings, sync, language, tr, error } = useSettings('panelTitle');
  const consumedSelection = useRef('');

  useEffect(() => {
    let disposed = false;
    async function accept(task?: PendingSelection) {
      if (!task?.id || !task.text.trim()) return;
      const [active] = await browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
      if (disposed || active?.id == null || active.id !== task.tabId || consumedSelection.current === task.id) return;
      consumedSelection.current = task.id;
      try {
        void browser.storage.session?.remove('pendingSelection').catch(() => {});
      } catch {
        // Ignore unimplemented session storage stub.
      }
      setHistory(false);
      setSelection(task);
    }
    try {
      void browser.storage.session?.get<{ pendingSelection?: PendingSelection }>('pendingSelection')
        .then(data => accept(data?.pendingSelection)).catch(() => {});
    } catch {
      // Ignore unimplemented session storage stub.
    }
    const listener = (message: SelectionMessage, sender: Browser.runtime.MessageSender) => {
      if (sender?.tab || (sender?.id && sender.id !== browser.runtime.id)) return;
      if (message?.type === 'selection-ready') void accept(message.task);
    };
    browser.runtime.onMessage.addListener(listener);
    return () => {
      disposed = true;
      browser.runtime.onMessage.removeListener(listener);
    };
  }, []);

  useEffect(() => {
    let revision = 0;
    let target = '';
    async function refresh() {
      const current = ++revision;
      const [active] = await browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
      if (current !== revision) return;
      const key = `${active?.id}:${active?.url}`;
      if (target !== key) {
        setTab(undefined);
        setCacheError('');
        const record = active?.url && /^https?:\/\//i.test(active.url)
          ? await findPage(active.url).catch(() => {
            if (current === revision) setCacheError('cacheFailed');
          }) : undefined;
        if (current !== revision) return;
        setCached(record || undefined);
        target = key;
      }
      setTab(active ?? null);
    }
    function update(_: number, changes: Browser.tabs.OnUpdatedInfo) {
      if (changes.url !== undefined || changes.title !== undefined) void refresh();
    }
    void refresh();
    browser.tabs.onActivated.addListener(refresh);
    browser.tabs.onUpdated.addListener(update);
    return () => {
      revision++;
      browser.tabs.onActivated.removeListener(refresh);
      browser.tabs.onUpdated.removeListener(update);
    };
  }, [history]);

  const theme = settings?.theme ?? 'system';
  function cycleTheme() {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]!;
    if (settings) setSettings({ ...settings, theme: next });
    void sync({ type: 'set-theme', theme: next });
  }

  const url = tab?.url ?? '';
  const title = tab?.title || cached?.title || tr('currentPage');
  const historyLabel = history ? tr('backPage') : tr('history');
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  if (!settings && !error) return null;
  const themeTitle = tr('currentTheme', tr(theme));
  return (
    <Language value={language}><div className="panel-shell mx-auto max-w-2xl">
      <header className="panel-header">
        <div className="flex items-center gap-1">
          <h1 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
            <FileText size={17} className="accent shrink-0" /><span className="truncate">{tr('panelTitle')}</span>
          </h1>
          <ActionTooltip label={tr('switchLanguage')}>
            <button className="icon ml-auto text-xs font-semibold" aria-label={tr('switchLanguage')}
              onClick={() => void sync({ type: 'set-ui-language', language: language === 'en' ? 'zh-CN' : 'en' })}>
              {language === 'en' ? 'ZH' : 'EN'}
            </button>
          </ActionTooltip>
          <ActionTooltip label={historyLabel}>
            <button className="icon" aria-label={historyLabel} onClick={() => {
              setSelection(undefined);
              if (history) setTab(undefined);
              setHistory(!history);
            }}>
              {history ? <ArrowLeft size={17} /> : <History size={17} />}
            </button>
          </ActionTooltip>
          <ActionTooltip label={themeTitle}>
            <button className="icon" aria-label={themeTitle} onClick={cycleTheme}><ThemeIcon size={16} /></button>
          </ActionTooltip>
          <ActionTooltip label={tr('openSettings')}>
            <button className="icon" aria-label={tr('openSettings')} onClick={() => void browser.runtime.openOptionsPage()}>
              <Settings size={16} />
            </button>
          </ActionTooltip>
        </div>
        {settings && <div className="mt-1.5 grid grid-cols-2 gap-2">
          <PillSelect aria-label={tr('currentModel')} value={settings.activeProfileId}
            options={settings.profiles.map(p => ({ value: p.id, label: profileName(p.name, language) }))}
            onValueChange={id => {
              const profile = settings.profiles.find(p => p.id === id);
              if (!profile) return;
              setSettings({ ...settings, activeProfileId: id, profile });
              void sync({ type: 'activate-profile', id });
            }} />
          <PillSelect aria-label={tr('currentTemplate')} value={settings.activeTemplateId}
            options={settings.templates.map(t => ({ value: t.id, label: t.name }))}
            onValueChange={id => {
              setSettings({ ...settings, activeTemplateId: id });
              void sync({ type: 'activate-template', id });
            }} />
        </div>}
      </header>
      <ReadingViewport key={history ? 'history' : selection?.id ?? `${tab?.id}:${url}`}>
        {error && <p role="alert">{error}</p>}
        {history ? settings && <HistoryView tab={tab} profile={settings.profile} />
          : selection ? settings && <SelectionSummary task={selection} settings={settings}
            onBack={() => setSelection(undefined)} /> : <>
            {cacheError && <p role="alert">{tr(cacheError)}</p>}
            {tab === undefined ? <p className="muted mt-3" role="status">{tr('readingTab')}</p>
              : tab?.id != null && /^https?:\/\//i.test(url)
                ? settings && <Summary title={title} tabId={tab.id} url={url} settings={settings} cached={cached} onSaved={setCached} />
                : <>{tab && <PageCard title={title} url={url} />}<p role="alert">{tr('restricted')}</p></>}
          </>}
      </ReadingViewport>
    </div></Language>
  );
}
