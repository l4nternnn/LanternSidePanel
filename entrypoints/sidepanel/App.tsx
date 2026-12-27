import { ArrowLeft, History, Monitor, Moon, Plus, Settings, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { browser, type Browser } from 'wxt/browser';
import { ActionTooltip } from '../../src/components/ui';
import { completeOnboarding } from '../../src/shared/client';
import { Language, useSettings } from '../../src/shared/useSettings';
import { normalizeUrl, videoTarget } from '../../src/shared/url';
import { findPage } from '../../src/shared/history';
import type { ChatRequest, PendingSelection, SelectionMessage, SummaryRecord, ThemeMode } from '../../src/shared/types';
import { Conversation, PanelActions } from './Conversation';
import { HistoryView } from './HistoryView';
import { needsKey } from './ModelSetup';
import { Onboarding } from './Onboarding';
import { ReadingViewport } from './ReadingViewport';
import { SelectionSummary } from './SelectionSummary';
import { Summary } from './Summary';

const THEME_ORDER: ThemeMode[] = ['system', 'light', 'dark'];

export default function Panel() {
  const [tab, setTab] = useState<Browser.tabs.Tab | null>();
  const [cache, setCache] = useState<{ url: string; record?: SummaryRecord; failed?: boolean }>();
  const [selection, setSelection] = useState<PendingSelection>();
  const [history, setHistory] = useState(false);
  const [summary, setSummary] = useState<{
    tabId: number; url: string; title: string; cached?: SummaryRecord; initialTemplate?: string;
  }>();
  const [session, setSession] = useState(0);
  const [enrolling, setEnrolling] = useState(false);
  const { settings, setSettings, sync, mutate, language, tr, error } = useSettings('panelTitle');
  const consumedSelection = useRef('');
  // Keep step two mounted after step one supplies the missing key.
  const onboarding = settings && !settings.onboardingCompleted && (enrolling || needsKey(settings.profile));
  useEffect(() => {
    if (settings && !settings.onboardingCompleted && !onboarding) void completeOnboarding(sync);
  }, [settings?.onboardingCompleted, onboarding]);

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
      setSummary(undefined);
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
    async function refresh() {
      const current = ++revision;
      const [active] = await browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
      if (current !== revision) return;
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
  }, []);

  const url = tab?.url ?? '';
  const cacheUrl = /^https?:\/\//i.test(url) ? normalizeUrl(url) : '';
  const readingTab = tab === undefined;
  useEffect(() => {
    if (readingTab || history) return;
    if (!cacheUrl) {
      setCache({ url: '' });
      return;
    }
    let active = true;
    void findPage(cacheUrl).then(record => {
      if (active) setCache({ url: cacheUrl, record });
    }, () => { if (active) setCache({ url: cacheUrl, failed: true }); });
    return () => { active = false; };
  }, [cacheUrl, readingTab, history]);

  const theme = settings?.theme ?? 'system';
  function cycleTheme() {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]!;
    if (settings) setSettings({ ...settings, theme: next });
    void sync({ type: 'set-theme', theme: next });
  }

  const currentCache = cache?.url === cacheUrl ? cache : undefined;
  const saved = currentCache?.record;
  const title = tab?.title || saved?.title || tr('currentPage');
  const tabContext: ChatRequest['tabContext'] = tab?.id != null && /^https?:\/\//i.test(url) ? {
    tabId: tab.id, url, title: tab.title ?? '', sourceType: videoTarget(new URL(url))?.sourceType ?? 'webpage',
  } : undefined;
  const viewportKey = history ? 'history' : onboarding ? 'setup' : selection?.id ?? session;
  function content() {
    if (!settings) return null;
    if (history) return <HistoryView tab={tab} settings={settings} />;
    if (onboarding) return <Onboarding profile={settings.profile} mutate={mutate} onContinue={setEnrolling} />;
    if (selection) return <SelectionSummary task={selection} settings={settings} onBack={() => setSelection(undefined)} />;
    if (!cache) return <p className="muted mt-3" role="status">{tr('readingTab')}</p>;
    if (summary) return <Summary {...summary} settings={settings} onSaved={record => {
      setCache(current => current?.url === record.normalizedUrl ? { url: current.url, record } : current);
    }} />;
    return <Conversation settings={settings} start={{
      url, title, cached: saved, checking: !!cacheUrl && !currentCache, cacheFailed: currentCache?.failed,
      onSummary: templateId => {
        if (!tabContext || !currentCache) return;
        if (templateId && templateId !== settings.activeTemplateId) void sync({ type: 'activate-template', id: templateId });
        setSummary({ title, tabId: tabContext.tabId, url, cached: saved, initialTemplate: templateId });
      },
    }} />;
  }
  const historyLabel = history ? tr('backPage') : tr('history');
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  if (!settings && !error) return null;
  const themeTitle = tr('currentTheme', tr(theme));
  return (
    <Language value={language}><div className="panel-shell mx-auto">
      <header className="panel-header">
        <div className="flex items-center gap-1">
          <ActionTooltip label={tr('newChat')}>
            <button className="icon" aria-label={tr('newChat')} onClick={() => {
              setSelection(undefined);
              setSummary(undefined);
              setHistory(false);
              setSession(n => n + 1);
            }}><Plus size={19} /></button>
          </ActionTooltip>
          <ActionTooltip label={historyLabel}>
            <button className="icon" aria-label={historyLabel} onClick={() => {
              setSelection(undefined);
              setSummary(undefined);
              setCache(undefined);
              setHistory(!history);
            }}>
              {history ? <ArrowLeft size={17} /> : <History size={17} />}
            </button>
          </ActionTooltip>
          <ActionTooltip label={themeTitle}>
            <button className="icon ml-auto" aria-label={themeTitle} onClick={cycleTheme}><ThemeIcon size={16} /></button>
          </ActionTooltip>
          <ActionTooltip label={tr('openSettings')}>
            <button className="icon" aria-label={tr('openSettings')} onClick={() => void browser.runtime.openOptionsPage()}>
              <Settings size={16} />
            </button>
          </ActionTooltip>
        </div>
      </header>
      <PanelActions value={{ tabContext, mutate }}>
        <ReadingViewport key={viewportKey}>
          {error && <p role="alert">{error}</p>}
          {content()}
        </ReadingViewport>
      </PanelActions>
    </div></Language>
  );
}
