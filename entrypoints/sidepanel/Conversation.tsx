import { ArrowDown, Trash2 } from 'lucide-react';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActionTooltip, ConfirmDialog } from '../../src/components/ui';
import { clearMessages, deleteRecord, listMessages } from '../../src/shared/history';
import { useLanguage } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import { useStream } from './useStream';
import type { ChatMessage, ChatRequest, Mutate, PublicSettings, SummaryRecord } from '../../src/shared/types';
import { Composer } from './Composer';
import { ExportActions } from './ExportActions';
import type { StartProps } from './StartView';
import { SummaryBody, type Body } from './SummaryBody';
import { ReadingArea } from './ReadingViewport';
import { ModelSetup, needsKey } from './ModelSetup';
import { UserBubble } from './UserBubble';

export const PanelActions = createContext<{ tabContext?: ChatRequest['tabContext']; mutate: Mutate } | null>(null);

function Reply({ model, ...body }: Body & { model: string }) {
  return <>
    <strong className="badge">{model}</strong>
    <SummaryBody {...body} />
  </>;
}

function useChatScroll(viewport: HTMLElement | null, running: boolean, { text, thinking, toolCalls, citations }: ReturnType<typeof useStream>) {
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
  }, [viewport, running, text, thinking, toolCalls, citations]);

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

export function Conversation({ record, settings, start, target, onBusy, onMessages, onChatDeleted, setupRequested }: {
  record?: SummaryRecord; settings: PublicSettings; start?: StartProps; target?: Body['target']; setupRequested?: boolean;
  onBusy?: (busy: boolean) => void; onMessages?: (messages: ChatMessage[]) => void;
  onChatDeleted?: () => void;
}) {
  const { profile } = settings;
  const actions = useContext(PanelActions)!;
  const [messages, setMessages] = useState<ChatMessage[] | undefined>(record ? undefined : []);
  const [chat, setChat] = useState(record?.recordType === 'chat' ? record : undefined);
  const [question, setQuestion] = useState<{ request: ChatRequest; model: string }>();
  const [showSetup, setShowSetup] = useState(false);
  const { tr } = useLanguage();
  const [error, setError] = useState<MessageKey | ''>('');
  const [clearing, setClearing] = useState(false);
  const stream = useStream();
  const running = stream.status === 'running';
  const { viewport, dock } = useContext(ReadingArea);
  const scroll = useChatScroll(messages ? viewport : null, running, stream);
  useEffect(() => { setShowSetup(false); }, [profile.id, profile.hasApiKey]);
  useEffect(() => {
    if (!record) return;
    let active = true;
    setMessages(undefined);
    void listMessages(record.id).then(rows => {
      if (active) setMessages(rows);
    }, () => { if (active) setError('chatFailed'); });
    return () => { active = false; };
  }, [record?.id]);
  useEffect(() => { onMessages?.(messages ?? []); }, [onMessages, messages]);
  useLayoutEffect(() => { onBusy?.(running || clearing); }, [onBusy, running, clearing]);

  const followUp = !!record && record.recordType !== 'chat';
  const recordId = followUp ? record.id : chat?.id;
  function ask(request: ChatRequest) {
    if (running || clearing) return false;
    if (needsKey(profile)) {
      setShowSetup(true);
      return false;
    }
    scroll.begin();
    setQuestion({ request, model: profile.model });
    stream.start({ ...request, recordId, profileId: profile.id }, ({ turn, record: saved }) => {
      if (saved?.recordType === 'chat') setChat(saved);
      setMessages(previous => [...previous ?? [], ...turn ?? []]);
      setQuestion(undefined);
    });
    return true;
  }
  async function clear() {
    if (!recordId) return;
    setClearing(true);
    try {
      if (followUp) await clearMessages(recordId);
      else {
        await deleteRecord(recordId);
        setChat(undefined);
        onChatDeleted?.();
      }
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
  const home = !question && !messages.length ? start : undefined;
  // Turns are append-only. Keep the same slots when a pending turn gets its saved IDs.
  const rows = messages.map(m => m.role === 'user'
    ? <UserBubble content={m.content} attachments={m.attachments} />
    : <Reply model={m.modelId} summaryMarkdown={m.content} thinkingText={m.thinkingText} usage={m.usage}
        target={target} toolCalls={m.toolCalls} citations={m.citations} />);
  if (question) rows.push(
    <UserBubble content={question.request.question} attachments={question.request.attachments} />,
    <Reply model={question.model} summaryMarkdown={stream.text} thinkingText={stream.thinking} usage={stream.usage}
      target={target} toolCalls={stream.toolCalls} citations={stream.citations} running={running} progress={tr('answering')} />,
  );
  return <>
    {error && <p role="alert">{tr(error)}</p>}
    {(messages.length > 0 || question) && <section className="conversation">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold">{tr(followUp ? 'conversation' : 'chat')}</h3>
        {chat && !!messages.length && <ExportActions record={chat} messages={messages} />}
        {!!messages.length && <ConfirmDialog title={tr(followUp ? 'clearChatTitle' : 'clearSession')} description={tr(followUp ? 'clearChatDescription' : 'clearSessionDescription')}
          cancelLabel={tr('cancel')} confirmLabel={tr('clearChat')} onConfirm={() => void clear()}
          trigger={<button className="ghost" disabled={running || clearing}>
            <Trash2 size={14} />{tr('clearChat')}</button>} />}
      </div>
      {rows.map((row, index) => <div key={index} className="mt-3">{row}</div>)}
      {question && <>
        {stream.status === 'stopped' && <p className="muted mt-2" role="status">{tr('stopped')}</p>}
        {stream.error && <p role="alert">{stream.error}</p>}
        {!running && <button className="ghost mt-2" onClick={() => ask(question.request)}>{tr('retryChat')}</button>}
      </>}
      {stream.warning && <p className="muted mt-2 text-xs" role="status">{stream.warning}</p>}
    </section>}
    {!home && dock && createPortal(<>
      {scroll.paused && (question || messages.length > 0) && <ActionTooltip label={tr('scrollToBottom')}>
        <button className="scroll-bottom icon" aria-label={tr('scrollToBottom')} onClick={scroll.resume}>
          <ArrowDown size={17} />
        </button>
      </ActionTooltip>}
      {setup}
    </>, dock)}
    {home && setup}
    <Composer settings={settings} {...actions} start={home} followUp={followUp} dock={dock}
      onSubmit={ask} running={running} disabled={clearing} onStop={stream.stop} />
  </>;
}
