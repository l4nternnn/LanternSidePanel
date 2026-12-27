import { ArrowLeft, Trash2 } from 'lucide-react';
import { useContext, useEffect, useState } from 'react';
import { type Browser } from 'wxt/browser';
import { ConfirmDialog, Disclosure } from '../../src/components/ui';
import { deleteRecord, historyMessageText, listHistory } from '../../src/shared/history';
import { stripMarkdownPreview } from '../../src/shared/markdown';
import { useLanguage } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import { recordTitle, trackLabel } from '../../src/shared/labels';
import { profileName } from '../../src/shared/profiles';
import type { ChatMessage, PageTarget, PublicSettings, SummaryRecord } from '../../src/shared/types';
import { normalizeUrl, videoTarget } from '../../src/shared/url';
import { SummaryBody } from './SummaryBody';
import { Summary } from './Summary';
import { ExportActions } from './ExportActions';
import { Conversation } from './Conversation';
import { ReadingArea } from './ReadingViewport';

const filters = ['all', 'summaries', 'chats'] as const;
type Filter = typeof filters[number];

function badge(record: SummaryRecord) {
  if (record.recordType === 'chat') return 'chat';
  if (record.recordType === 'selection') return 'selectionBadge';
  return record.sourceType === 'webpage' ? 'filterWebpage' : 'video';
}

export function HistoryView({ tab, settings }: { tab?: Browser.tabs.Tab | null; settings: PublicSettings }) {
  const [records, setRecords] = useState<SummaryRecord[]>();
  const [messageText, setMessageText] = useState<Map<string, string[]>>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [detail, setDetail] = useState<SummaryRecord>();
  const [page, setPage] = useState<PageTarget>();
  const [detailMessages, setDetailMessages] = useState<ChatMessage[]>([]);
  const { viewport } = useContext(ReadingArea);
  const { language, tr } = useLanguage();
  const [error, setError] = useState<MessageKey | ''>('');
  useEffect(() => {
    if (detail) return;
    let active = true;
    void listHistory().then(rows => { if (active) setRecords(rows); }, () => setError('historyFailed'));
    void historyMessageText().then(text => { if (active) setMessageText(text); }, () => setError('historyFailed'));
    return () => { active = false; };
  }, [detail]);
  async function remove(id: string) {
    try {
      await deleteRecord(id);
      setRecords(current => current?.filter(r => r.id !== id));
      setError('');
    } catch {
      setError('deleteFailed');
    }
  }
  const tabUrl = tab?.url ? URL.parse(tab.url) : null;
  const target = detail?.recordType === 'page' && tab?.id != null && tabUrl && videoTarget(tabUrl) &&
    normalizeUrl(tabUrl.href) === detail.normalizedUrl ? { tabId: tab.id, url: tabUrl.href } : undefined;
  function backToList() {
    setDetail(undefined);
    setPage(undefined);
    setDetailMessages([]);
  }
  const back = <button className="accent px-0" onClick={backToList}><ArrowLeft size={16} />{tr('backList')}</button>;
  if (detail && page) return <>
    {back}
    <Summary {...page} title={detail.title} settings={settings} cached={detail} onSaved={setDetail} />
  </>;
  if (detail) return <section>
    {back}
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {detail.recordType === 'selection' && <span className="badge">{tr('selectionBadge')}</span>}
      <h2 className="text-base font-semibold">{recordTitle(detail, language)}</h2>
    </div>
    {/^https?:\/\//i.test(detail.rawUrl) && (
      <a className="accent text-xs underline" href={detail.rawUrl} target="_blank" rel="noreferrer">{detail.domain}</a>
    )}
    <p className="muted mt-1 text-xs">{new Date(detail.updatedAt).toLocaleString(language)} · {profileName(detail.profileName, language)} · {detail.modelId}</p>
    {detail.activeTrackInfo && <p className="muted text-xs">{tr('subtitles', trackLabel(detail.activeTrackInfo, language))}</p>}
    {detail.recordType !== 'chat' && <>
      <Disclosure label={tr('source')}>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs">{detail.extractedText}</pre>
      </Disclosure>
      <SummaryBody {...detail} target={target} actions={<ExportActions record={detail} messages={detailMessages} />} />
    </>}
    <Conversation record={detail} settings={settings} target={target} onMessages={setDetailMessages} onChatDeleted={backToList} />
  </section>;
  const keyword = query.trim().toLowerCase();
  const matches = records?.filter(r => {
    if (filter !== 'all' && (filter === 'chats') !== (r.recordType === 'chat')) return false;
    const contains = (value: string) => value.toLowerCase().includes(keyword);
    return !keyword || [recordTitle(r, language), r.domain, r.summaryMarkdown].some(contains)
      || messageText?.get(r.id)?.some(contains);
  });
  return <section>
    <h2 className="text-base font-semibold">{tr('history')}</h2>
    <input type="search" aria-label={tr('search')} placeholder={tr('searchHint')} value={query}
      onChange={e => setQuery(e.target.value)} />
    <div role="group" aria-label={tr('sourceType')} className="source-filters mt-2 flex flex-wrap gap-1">
      {filters.map(source => <button type="button" key={source} aria-pressed={source === filter}
        onClick={() => setFilter(source)}>
        {tr(source)}
      </button>)}
    </div>
    {error && <p role="alert">{tr(error)}</p>}
    {matches?.length === 0 && <p className="muted my-5 text-center">{records?.length ? tr('noMatches') : tr('emptyHistory')}</p>}
    <ul className="history-list">
      {matches?.map(r => <li key={r.id} className="py-3">
        <div className="flex items-start gap-2">
          <button className="min-w-0 flex-1 flex-col items-start gap-1 p-0 text-left" aria-label={recordTitle(r, language)}
            onClick={() => {
              if (viewport) viewport.scrollTop = 0;
              if (r.recordType === 'page' && tab?.id != null && tabUrl && normalizeUrl(tabUrl.href) === r.normalizedUrl) {
                setPage({ tabId: tab.id, url: tabUrl.href });
              }
              setDetail(r);
            }}>
            <div className="flex items-center gap-1.5">
              <span className="badge">{tr(badge(r))}</span>
              <strong className="accent line-clamp-2">{recordTitle(r, language)}</strong>
            </div>
            {r.summaryMarkdown && <span className="line-clamp-2 text-sm font-normal">{stripMarkdownPreview(r.summaryMarkdown)}</span>}
            <span className="muted text-xs">{r.recordType === 'chat' ? r.modelId : r.domain} · {new Date(r.updatedAt).toLocaleString(language)}</span>
          </button>
          <ConfirmDialog title={tr('deleteRecordTitle')} description={tr('deleteRecordDescription', recordTitle(r, language))}
            cancelLabel={tr('cancel')} confirmLabel={tr('confirmDelete')} onConfirm={() => void remove(r.id)}
            trigger={<button className="icon shrink-0" title={tr('deleteRecord')} aria-label={tr('deleteTitle', recordTitle(r, language))}>
              <Trash2 size={16} /></button>} />
        </div>
      </li>)}
    </ul>
  </section>;
}
