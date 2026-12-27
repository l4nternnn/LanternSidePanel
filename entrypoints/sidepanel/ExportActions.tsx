import { Check, Copy, Download, MessagesSquare } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ActionTooltip } from '../../src/components/ui';
import { formatSummaryMarkdown, markdownFilename } from '../../src/shared/markdown';
import { downloadBlob } from '../../src/shared/download';
import { useLanguage } from '../../src/shared/useSettings';
import type { MessageKey } from '../../src/shared/i18n';
import type { ChatMessage, SummaryRecord } from '../../src/shared/types';

export function ExportActions({ record, messages }: { record: SummaryRecord; messages?: ChatMessage[] }) {
  const [copied, setCopied] = useState<'summary' | 'full' | ''>('');
  const { language, tr } = useLanguage();
  const chat = record.recordType === 'chat';
  const [error, setError] = useState<MessageKey | ''>('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function exportText(mode: 'summary' | 'full', download = false) {
    setError('');
    try {
      const content = formatSummaryMarkdown(record, mode === 'full' ? messages : undefined, language);
      if (download) return downloadBlob(new Blob([content], { type: 'text/markdown;charset=utf-8' }),
        markdownFilename(record, language));
      await navigator.clipboard.writeText(content);
      setCopied(mode);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(''), 2000);
    } catch {
      setError(download ? 'markdownFailed' : 'copyFailed');
    }
  }

  return <>
    <div className="copy-bar">
      {(['summary', 'full'] as const).map(mode => {
        const full = mode === 'full';
        if (chat && !full) return null;
        if (full && !messages?.length) return null;
        const download = tr(chat ? 'downloadChat' : full ? 'downloadFull' : 'downloadMarkdown');
        const copy = copied === mode ? tr(full ? 'copiedFull' : 'copied') : tr(chat ? 'copyChat' : full ? 'copyFull' : 'copyMarkdown');
        const Icon = copied === mode ? Check : full ? MessagesSquare : Copy;
        return <div key={mode} className="flex">
          <ActionTooltip label={copy}>
            <button type="button" className="icon" data-copied={copied === mode} onClick={() => void exportText(mode)}>
              <Icon size={16} /><span className="sr-only" aria-live="polite">{copy}</span>
            </button>
          </ActionTooltip>
          <ActionTooltip label={download}>
            <button type="button" className="icon" aria-label={download}
              onClick={() => void exportText(mode, true)}><Download size={16} /></button>
          </ActionTooltip>
        </div>;
      })}
    </div>
    {error && <p role="alert">{tr(error)}</p>}
  </>;
}
