import { BookOpen, Clock3, FileText, Globe, NotebookText, ScanLine } from 'lucide-react';
import type { ReactNode } from 'react';
import { ActionTooltip } from '../../src/components/ui';
import type { ChatRequest, SummaryRecord } from '../../src/shared/types';
import { useLanguage } from '../../src/shared/useSettings';

export interface StartProps {
  url: string;
  title: string;
  cached?: SummaryRecord;
  checking?: boolean;
  cacheFailed?: boolean;
  onSummary: (templateId?: string) => void;
}

export function StartView({ url, title, cached, checking, cacheFailed, onSummary, tabContext, onCapture, children }: StartProps & {
  tabContext?: ChatRequest['tabContext']; onCapture: () => void; children: ReactNode;
}) {
  const { tr } = useLanguage();
  const pageLabel = tabContext ? `${new URL(url).hostname} · ${title}` : '';
  const hour = new Date().getHours();
  const greeting = hour < 5 || hour >= 23 ? 'lateNight' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  return <section className="agent-start">
    <h1>{tr(greeting)}</h1>
    {children}
    {cacheFailed && <p role="alert">{tr('cacheFailed')}</p>}
    {checking ? <p className="muted text-center text-xs" role="status">{tr('readingTab')}</p> : tabContext ? <>
      <div className="context-strip">
        <ActionTooltip label={tr('editSource')}>
          <button className="page-pill" aria-label={`${pageLabel} · ${tr('editSource')}`} onClick={() => onSummary()}>
            <Globe size={14} /><span className="truncate" title={url}>{pageLabel}</span>
          </button>
        </ActionTooltip>
        {cached && <button className="cached-pill" onClick={() => onSummary()}><NotebookText size={14} />{tr('cached')}</button>}
      </div>
      <div className="quick-actions">
        <button onClick={() => onSummary('brief')}><FileText size={14} />{tr('briefAction')}</button>
        <button onClick={() => onSummary('deep')}><BookOpen size={14} />{tr('deepAction')}</button>
        {tabContext.sourceType !== 'webpage' &&
          <button onClick={() => onSummary('timeline')}><Clock3 size={14} />{tr('timelineAction')}</button>}
        <button onClick={onCapture}><ScanLine size={14} />{tr('analyzeScreenshot')}</button>
      </div>
    </> : <p className="muted text-center text-xs"><span>{url}</span> {tr('restricted')}</p>}
  </section>;
}
