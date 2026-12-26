import { ArrowDown, Send, Square, Trash2 } from 'lucide-react';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActionTooltip, AutoGrowTextarea, ConfirmDialog } from '../../src/components/ui';
import { clearMessages, listMessages } from '../../src/shared/history';
import { useLanguage } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import { useStream } from './useStream';
import type { ChatMessage, PublicProfile, SummaryRecord } from '../../src/shared/types';
import { SummaryBody, type Body } from './SummaryBody';
import { ReadingArea } from './ReadingViewport';
import { ModelSetup, needsKey } from './ModelSetup';

function useChatScroll(viewport: HTMLElement | null, running: boolean, text: string, thinking: string) {
  const [paused, setPaused] = useState(false);
  const sticky = useRef(true);
  const returning = useRef(false);
  const lastTop = useRef(0);

  useLayoutEffect(() => {
    if (!viewport) return;
    const track = () => {
      const distance = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
      const upward = viewport.scrollTop < lastTop.current;
      lastTop.current = viewport.scrollTop;
      if (upward || distance <= 1) returning.current = false;
      sticky.current = returning.current || distance <= 1 || (!upward && distance <= 64);
      setPaused(!sticky.current);
    };
    track();
    viewport.addEventListener('scroll', track);
    return () => viewport.removeEventListener('scroll', track);
  }, [viewport]);

  function begin() {
    sticky.current = true;
    setPaused(false);
  }

  const wasRunning = useRef(false);
  useLayoutEffect(() => {
    if (viewport && sticky.current && (running || wasRunning.current)) {
      viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
      lastTop.current = viewport.scrollTop;
      returning.current = false;
    }
    wasRunning.current = running;
  }, [viewport, running, text, thinking]);

  function resume() {
    if (!viewport) return;
    sticky.current = true;
    returning.current = true;
    setPaused(false);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }
  return { paused, begin, resume };
}

export function Conversation({ record, profile, target, onBusy, onMessages, setupRequested }: {
  record: SummaryRecord; profile: PublicProfile; target?: Body['target']; setupRequested?: boolean;
  onBusy?: (busy: boolean) => void; onMessages?: (messages: ChatMessage[]) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>();
  const [draft, setDraft] = useState('');
  const [question, setQuestion] = useState<{ text: string; model: string }>();
  const [showSetup, setShowSetup] = useState(false);
  const { tr } = useLanguage();
  const [error, setError] = useState<MessageKey | ''>('');
  const [clearing, setClearing] = useState(false);
  const stream = useStream();
  const running = stream.status === 'running';
  const { viewport, dock } = useContext(ReadingArea);
  const scroll = useChatScroll(messages ? viewport : null, running, stream.text, stream.thinking);
  useEffect(() => { setShowSetup(false); }, [profile.id, profile.hasApiKey]);
  useEffect(() => {
    let active = true;
    setMessages(undefined);
    void listMessages(record.id).then(rows => {
      if (active) setMessages(rows);
    }, () => { if (active) setError('chatFailed'); });
    return () => { active = false; };
  }, [record.id]);
  useEffect(() => { onMessages?.(messages ?? []); }, [onMessages, messages]);
  useEffect(() => { onBusy?.(running || clearing); }, [onBusy, running, clearing]);

  function ask(text: string) {
    if (!text.trim() || running || clearing) return;
    if (needsKey(profile)) return setShowSetup(true);
    scroll.begin();
    setQuestion({ text: text.trim(), model: profile.model });
    setDraft('');
    stream.start({ type: 'chat', recordId: record.id, profileId: profile.id, question: text.trim() }, ({ turn }) => {
      setMessages(previous => [...previous ?? [], ...turn ?? []]);
      setQuestion(undefined);
    });
  }
  async function clear() {
    setClearing(true);
    try {
      await clearMessages(record.id);
      setMessages([]);
      setQuestion(undefined);
      setError('');
    } catch {
      setError('clearFailed');
    } finally {
      setClearing(false);
    }
  }
  const setup = (showSetup || setupRequested) && needsKey(profile) && <ModelSetup compact />;
  if (!messages) return <>{setup}{error && <p role="alert">{tr(error)}</p>}</>;
  return <>
    {error && <p role="alert">{tr(error)}</p>}
    {(messages.length > 0 || question) && <section className="conversation">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{tr('conversation')}</h3>
        {!!messages.length && <ConfirmDialog title={tr('clearChatTitle')} description={tr('clearChatDescription')}
          cancelLabel={tr('cancel')} confirmLabel={tr('clearChat')} onConfirm={() => void clear()}
          trigger={<button className="ghost" disabled={running || clearing}>
            <Trash2 size={14} />{tr('clearChat')}</button>} />}
      </div>
      {messages.map(m => <div key={m.id} className="mt-3">
        {m.role === 'user' ? <p className="question">{m.content}</p> : <>
          <strong className="badge">{m.modelId}</strong>
          <SummaryBody summaryMarkdown={m.content} thinkingText={m.thinkingText} usage={m.usage} target={target} />
        </>}
      </div>)}
      {question && <>
        <p className="question">{question.text}</p>
        <strong className="badge mt-3">{question.model}</strong>
        <SummaryBody summaryMarkdown={stream.text} thinkingText={stream.thinking} usage={stream.usage} target={target}
          running={running} progress={tr('answering')} />
        {stream.status === 'stopped' && <p className="muted mt-2" role="status">{tr('stopped')}</p>}
        {stream.error && <p role="alert">{stream.error}</p>}
        {!running && <button className="ghost mt-2" onClick={() => ask(question.text)}>{tr('retryChat')}</button>}
      </>}
    </section>}
    {dock && createPortal(<>
      {scroll.paused && (question || messages.length > 0) && <ActionTooltip label={tr('scrollToBottom')}>
        <button className="scroll-bottom icon" aria-label={tr('scrollToBottom')} onClick={scroll.resume}>
          <ArrowDown size={17} />
        </button>
      </ActionTooltip>}
      {setup}
      <form className="composer" onSubmit={e => { e.preventDefault(); ask(draft); }}>
        <AutoGrowTextarea aria-label={tr('question')} placeholder={tr('ask')} value={draft}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ask(draft);
            }
          }} />
        {running ? <button type="button" className="secondary" title={tr('stop')} aria-label={tr('stop')}
          onClick={stream.stop}><Square size={16} fill="currentColor" /></button>
          : <button type="submit" className="primary" title={tr('send')} aria-label={tr('send')}
            disabled={!draft.trim() || clearing}><Send size={17} /></button>}
      </form>
    </>, dock)}
  </>;
}
