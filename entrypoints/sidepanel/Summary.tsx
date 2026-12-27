import { Captions, CaptionsOff, Globe, RefreshCw, RotateCcw, Sparkles, Square } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActionTooltip, ConfirmDialog, Disclosure, PillSelect } from '../../src/components/ui';
import { send } from '../../src/shared/client';
import { useLanguage } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import { listMessages } from '../../src/shared/history';
import { trackLabel } from '../../src/shared/labels';
import { videoTarget } from '../../src/shared/url';
import { useStream } from './useStream';
import type { ChatMessage, ExtractedContent, PublicSettings, SummaryRecord } from '../../src/shared/types';
import { SummaryBody } from './SummaryBody';
import { ExportActions } from './ExportActions';
import { Conversation } from './Conversation';
import { ModelSetup, needsKey } from './ModelSetup';

export function PageCard({ title, url, children }: { title: string; url: string; children?: ReactNode }) {
  const { tr } = useLanguage();
  const parsed = URL.parse(url);
  const video = parsed && videoTarget(parsed);
  return <section className="page-card" aria-label={tr('currentPage')}>
    <div className="muted flex items-center gap-1.5 text-xs">
      <Globe size={13} className="shrink-0" />
      <span className="accent shrink-0">{tr(video?.sourceType ?? 'webpage')}</span>
      <span className="truncate" title={url}>{url}</span>
    </div>
    <h2 className="mt-1 line-clamp-2 text-sm font-semibold" title={title}>{title}</h2>
    {children}
  </section>;
}

export function Summary({ title, tabId, url, settings, cached, onSaved, initialTemplate }: {
  initialTemplate?: string;
  title: string;
  tabId: number; url: string; settings: PublicSettings; cached?: SummaryRecord; onSaved: (record: SummaryRecord) => void;
}) {
  const { language, tr } = useLanguage();
  const editor = useRef<HTMLTextAreaElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const video = videoTarget(new URL(url));
  const missingKey = needsKey(settings.profile);
  const [showSetup, setShowSetup] = useState(false);
  const [record, setRecord] = useState(cached);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatting, setChatting] = useState(false);
  const [confirmation, setConfirmation] = useState<{ input?: ExtractedContent; templateId: string }>();
  const [checking, setChecking] = useState(false);
  const stream = useStream(cached);
  const { text, thinking, usage, progress, chunkSummaries, error, warning, status } = stream;
  const [source, setSource] = useState<ExtractedContent | undefined>(() => cached && ({
    rawUrl: url, normalizedUrl: cached.normalizedUrl, title: cached.title, sourceType: cached.sourceType,
    text: cached.extractedText, charCount: cached.extractedText.length,
    extractionMethod: cached.activeTrackInfo ? 'subtitle' : 'manual', activeTrackId: cached.activeTrackInfo?.id,
  }));
  const tracks = source?.tracks ?? cached?.trackOptions ?? (cached?.activeTrackInfo ? [cached.activeTrackInfo] : []);
  const [loading, setLoading] = useState(false);
  const [previewError, setPreviewError] = useState<MessageKey | ''>('');
  const [resultTrack, setResultTrack] = useState(cached?.activeTrackInfo);

  const autoPreview = !!video && !missingKey && !source && !loading && !previewError;
  const quickStart = useRef(initialTemplate);
  useEffect(() => {
    if (autoPreview) void preview();
  }, [autoPreview]);
  useEffect(() => {
    if (!quickStart.current || missingKey || (video && !source)) return;
    const templateId = quickStart.current;
    quickStart.current = undefined;
    if (!source?.subtitleNotice) void requestStart(source, templateId);
  }, [source, missingKey]);
  useEffect(() => { setShowSetup(false); }, [settings.activeProfileId, missingKey]);

  async function preview(trackId?: string) {
    setLoading(true);
    setPreviewError('');
    try {
      const result = await send({ type: 'preview', tabId, url, trackId });
      if ('error' in result) setPreviewError(result.errorKey);
      else setSource(result.page);
    } catch {
      setPreviewError('previewFailed');
    } finally {
      setLoading(false);
    }
  }

  async function requestStart(input = source, templateId = settings.activeTemplateId) {
    if (missingKey) return setShowSetup(true);
    if (record) {
      setChecking(true);
      try {
        if ((await listMessages(record.id)).length) return setConfirmation({ input, templateId });
      } catch {
        return setPreviewError('checkChatFailed');
      } finally {
        setChecking(false);
      }
    }
    start(input, templateId);
  }

  function start(input = source, templateId = settings.activeTemplateId) {
    setConfirmation(undefined);
    if (missingKey) return setShowSetup(true);
    setChatMessages([]);
    stream.start({
      type: 'start', tabId, url, source: input, trackOptions: input?.tracks ? undefined : tracks,
      profileId: settings.activeProfileId, templateId,
    }, event => {
      setResultTrack(event.record?.activeTrackInfo ?? tracks.find(t => t.id === input?.activeTrackId));
      if (event.record) {
        setRecord(event.record);
        onSaved(event.record);
      }
    });
  }

  const running = status === 'running';
  if (missingKey && !record && !running && !text) return <>
    <PageCard title={title} url={url} />
    <ModelSetup />
  </>;
  const locked = running || chatting || checking || !!confirmation;
  const previous = record && (error || status === 'stopped') ? record : undefined;
  const displayedTrack = previous ? previous.activeTrackInfo : !running && text ? resultTrack : undefined;
  const regenerate = !running && !error && !!(text || record);
  const disabled = locked || loading || (video ? !source || !!source.subtitleNotice : source && !source.text.trim());
  const fallback = source?.subtitleNotice && !loading;
  const action = <button ref={actionRef} className={regenerate ? 'ghost' : 'primary w-full'} disabled={disabled}
    onClick={() => void requestStart()}>
    {regenerate || error ? <RotateCcw size={regenerate ? 13 : 16} /> : <Sparkles size={16} />}
    {tr(error ? 'retry' : regenerate ? 'regenerate' : 'start')}
  </button>;
  return (
    <>
      <PageCard title={title} url={url}>
        {video && <div className="video-strip">
          <Captions size={16} />
          {tracks.length ? <PillSelect aria-label={tr('track')} placeholder={tr('selectTrack')}
            disabled={loading || locked || (tracks.length === 1 && !!source?.activeTrackId)}
            value={source?.activeTrackId ?? ''} onValueChange={id => void preview(id)}
            options={tracks.map(t => ({ value: t.id, label: trackLabel(t, language) }))} />
            : <span>{tr('track')}</span>}
          <ActionTooltip label={tr('reloadSubtitles')}>
            <button className="icon" aria-label={tr('reloadSubtitles')} disabled={loading || locked}
              onClick={() => void preview()}><RefreshCw size={15} /></button>
          </ActionTooltip>
        </div>}
        {loading && video && <p className="muted text-xs" role="status">{tr('readingSubtitles')}</p>}
        <div className="page-actions">
          <Disclosure label={tr('editSource')} open={editing} onOpenChange={open => {
            setEditing(open);
            if (open && !source && !loading) void preview();
          }}>
            {!video && loading && <p role="status">{tr('extracting')}</p>}
            {source && <>
              <textarea ref={editor} aria-label={tr('sourceText')} rows={7} value={source.text} readOnly={locked || loading}
                onChange={e => setSource({
                  ...source, subtitleNotice: undefined, subtitleNoticeKey: undefined, text: e.target.value, charCount: e.target.value.length,
                  extractionMethod: source.extractionMethod === 'subtitle' ? 'subtitle' : 'manual',
                })} />
              <p className="muted mt-1 text-right text-xs">{tr('chars', source.charCount)}</p>
            </>}
          </Disclosure>
          {regenerate && action}
        </div>
      </PageCard>
      {missingKey && showSetup && !record && <ModelSetup compact />}
      {fallback && source && <section className="subtitle-notice">
        <h3 className="notice flex items-center gap-2 font-semibold">
          <CaptionsOff size={18} className="shrink-0" />
          {source.subtitleNoticeKey ? tr(source.subtitleNoticeKey) : source.subtitleNotice}
        </h3>
        <p className="muted text-sm">{tr('subtitleFallback')}</p>
        <button className="primary" disabled={locked} onClick={() => {
          const text = [source.title, source.description].filter(Boolean).join('\n\n');
          const metadata: ExtractedContent = {
            ...source, subtitleNotice: undefined, subtitleNoticeKey: undefined, extractionMethod: 'metadata-fallback', text, charCount: text.length,
          };
          setSource(metadata);
          void requestStart(metadata);
        }}>{tr('metadata')}</button>
        <button className="ghost" disabled={locked} onClick={() => {
          setSource({ ...source, subtitleNotice: undefined, subtitleNoticeKey: undefined, extractionMethod: 'manual', text: '', charCount: 0 });
          setEditing(true);
          requestAnimationFrame(() => editor.current?.focus());
        }}>{tr('manual')}</button>
      </section>}
      {previewError && <p role="alert">{tr(previewError)}</p>}
      {running ? (
        <button className="secondary w-full" onClick={stream.stop}>
          <Square size={14} fill="currentColor" />{tr('stop')}
        </button>
      ) : !regenerate && !fallback && action}
      {record && <ConfirmDialog open={!!confirmation} onOpenChange={open => { if (!open) setConfirmation(undefined); }}
        onCloseAutoFocus={() => actionRef.current?.focus()}
        title={tr('regenerateTitle')} description={tr('regenerateDescription')}
        cancelLabel={tr('cancel')} confirmLabel={tr('confirmSummary')}
        onConfirm={() => { if (confirmation) start(confirmation.input, confirmation.templateId); }} />}
      {status === 'cached' && <span className="badge">{tr('cached')}</span>}
      {error && <p role="alert">{error}</p>}
      {warning && <p role="alert">{warning}</p>}
      {displayedTrack && displayedTrack.id !== source?.activeTrackId &&
        <p className="muted mt-3 text-xs">{tr('summaryTrack', trackLabel(displayedTrack, language))}</p>}
      {status === 'stopped' && <p className="muted mt-4" role="status">{tr('stopped')}</p>}
      <SummaryBody key={status} summaryMarkdown={text} thinkingText={thinking} usage={usage}
        running={running} progress={progress}
        actions={record && !running && <ExportActions record={record} messages={chatMessages} />}
        target={video ? { tabId, url } : undefined}
        chunkSummaries={status === 'done' || status === 'cached' ? chunkSummaries : undefined} {...previous} />
      {record && !running && <Conversation record={record} settings={settings} setupRequested={showSetup}
        target={video ? { tabId, url } : undefined} onBusy={setChatting} onMessages={setChatMessages} />}
    </>
  );
}
