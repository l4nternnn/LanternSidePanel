import { Check, CircleAlert, FileText, Link2, LoaderCircle, ScanLine, Search, Wrench } from 'lucide-react';
import { Disclosure } from '../../src/components/ui';
import { toolArgument } from '../../src/shared/labels';
import { useLanguage } from '../../src/shared/useSettings';
import type { ToolStep } from './useStream';

function argument({ name, argumentsSummary }: ToolStep) {
  if (/^\{\s*"(query|url)"/.test(argumentsSummary)) {
    try {
      return toolArgument({ name, arguments: JSON.parse(argumentsSummary) });
    } catch {
      // Older traces may contain truncated JSON. Never expose raw arguments.
      return '';
    }
  }
  return toolArgument({ name, arguments: { url: argumentsSummary, query: argumentsSummary } });
}

export function ToolTrace({ steps }: { steps?: ToolStep[] }) {
  const { tr } = useLanguage();
  const tools = new Map([
    ['read_current_page', { Icon: FileText, label: tr('readPage') }],
    ['capture_current_page', { Icon: ScanLine, label: tr('capturePage') }],
    ['fetch_url', { Icon: Link2, label: tr('fetchUrl') }],
    ['web_search', { Icon: Search, label: tr('webSearch') }],
  ]);
  return steps?.map((step, index) => {
    const { Icon, label } = tools.get(step.name) ?? { Icon: Wrench, label: step.name };
    const args = argument(step);
    const ms = 'durationMs' in step ? step.durationMs : undefined;
    return <div className="tool-step" key={`${index}:${step.id}`}>
      <Disclosure label={<>
        <span className="flex items-center gap-1.5"><Icon size={14} />{label}</span>
        <span className="min-w-0 flex-1 truncate text-left" title={args}>{args}</span>
        <span className="tool-status" data-status={step.status} aria-live="polite">
          {step.status === 'running' && <><LoaderCircle size={14} className="animate-spin" />{tr('toolRunning')}</>}
          {step.status === 'success' && <><Check size={14} /><span className="sr-only">{tr('toolDone')}</span></>}
          {step.status === 'error' && <><CircleAlert size={13} />{tr('toolError')}</>}
          {step.status === 'stopped' && tr('stopped')}
        </span>
        {ms != null && <span className="muted tabular-nums">{ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`}</span>}
      </>}>
        <p className="muted whitespace-pre-wrap">{'resultSummary' in step ? step.resultSummary
          : tr(step.status === 'running' ? 'toolRunning' : 'stopped')}</p>
        {step.name === 'capture_current_page' && 'thumbnail' in step && step.thumbnail &&
          <img className="mt-2 max-h-36 rounded" src={step.thumbnail} alt={tr('screenshot')} />}
      </Disclosure>
    </div>;
  });
}
