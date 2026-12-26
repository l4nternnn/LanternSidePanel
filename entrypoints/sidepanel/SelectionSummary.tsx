import { ArrowLeft, Globe, RotateCcw, Sparkles, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Disclosure } from '../../src/components/ui';
import { useLanguage } from '../../src/shared/useSettings';
import { selectionLabel } from '../../src/shared/labels';
import { useStream } from './useStream';
import type { ChatMessage, PendingSelection, PublicSettings, SummaryRecord } from '../../src/shared/types';
import { SummaryBody } from './SummaryBody';
import { ExportActions } from './ExportActions';
import { Conversation } from './Conversation';
import { ModelSetup, needsKey } from './ModelSetup';

export function SelectionSummary({ task, settings, onBack }: {
  task: PendingSelection; settings: PublicSettings; onBack: () => void;
}) {
  const { language, tr } = useLanguage();
  const [record, setRecord] = useState<SummaryRecord>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const stream = useStream();
  const { text, thinking, usage, progress, chunkSummaries, error, warning, status } = stream;
  const started = useRef(false);
  const missingKey = needsKey(settings.profile);
  const [showSetup, setShowSetup] = useState(false);
  useEffect(() => { setShowSetup(false); }, [settings.activeProfileId, missingKey]);

  function start() {
    if (missingKey) return setShowSetup(true);
    setMessages([]);
    stream.start({
      type: 'selection', task, profileId: settings.activeProfileId, templateId: settings.activeTemplateId,
    }, event => setRecord(event.record));
  }

  useEffect(() => {
    if (started.current || missingKey) return;
    started.current = true;
    start();
  }, []);

  const running = status === 'running';
  const action = error ? 'retry' : status === 'stopped' ? 'regenerate' : 'start';
  return (
    <>
      <section className="page-card">
        <div className="flex items-center justify-between gap-2">
          <span className="badge">{tr('selection')}</span>
          <button className="ghost px-2 text-xs" onClick={onBack}><ArrowLeft size={14} />{tr('backPage')}</button>
        </div>
        <h2 className="mt-1 line-clamp-2 text-sm font-semibold">{selectionLabel(task.title, language)}</h2>
        {/^https?:\/\//i.test(task.rawUrl) && (
          <a className="accent mt-1 inline-flex max-w-full items-center gap-1.5 text-xs underline" href={task.rawUrl} target="_blank" rel="noreferrer">
            <Globe size={13} className="shrink-0" /><span className="truncate">{task.rawUrl}</span>
          </a>
        )}
        <Disclosure label={tr('selectionText', task.text.length)}>
          <p className="muted max-h-48 overflow-auto whitespace-pre-wrap text-xs">{task.text}</p>
        </Disclosure>
      </section>
      {missingKey && !running && !text ? <ModelSetup /> : running ? (
        <button className="secondary w-full" onClick={stream.stop}>
          <Square size={14} fill="currentColor" />{tr('stop')}
        </button>
      ) : (status === 'idle' || status === 'stopped') && (
        <button className="primary w-full" onClick={start}>
          {action === 'start' ? <Sparkles size={15} /> : <RotateCcw size={15} />}{tr(action)}
        </button>
      )}
      {missingKey && showSetup && text && <ModelSetup compact />}
      {error && <p role="alert">{error}</p>}
      {warning && <p role="alert">{warning}</p>}
      {status === 'stopped' && <p className="muted mt-3" role="status">{tr('stopped')}</p>}
      <SummaryBody key={status} summaryMarkdown={text} thinkingText={thinking} usage={usage}
        running={running} progress={progress || tr('summarizingSelection')}
        actions={record && !running && <ExportActions record={record} messages={messages} />}
        chunkSummaries={status === 'done' ? chunkSummaries : undefined} />
      {record && !running && <Conversation record={record} profile={settings.profile} onMessages={setMessages} />}
    </>
  );
}
