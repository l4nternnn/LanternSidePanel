import { ArrowUpRight, Check, Copy, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Markdown, { type ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Disclosure, SummarySkeleton } from '../../src/components/ui';
import { seekVideo } from '../../src/shared/client';
import { safeCitations } from '../../src/shared/markdown';
import { useLanguage } from '../../src/shared/useSettings';
import type { Citation, SeekRequest, SummaryRecord } from '../../src/shared/types';
import { ToolTrace } from './ToolTrace';
import type { ToolStep } from './useStream';

export type Body = Pick<SummaryRecord, 'summaryMarkdown' | 'thinkingText' | 'usage' | 'chunkSummaries'> & {
  target?: Pick<SeekRequest, 'tabId' | 'url'>;
  running?: boolean;
  progress?: string;
  actions?: ReactNode;
  toolCalls?: ToolStep[];
  citations?: Citation[];
};

function Sources({ citations }: { citations: Citation[] }) {
  const { tr } = useLanguage();
  const links = safeCitations(citations);
  if (!links.length) return null;
  const snippets = links.filter(item => item.snippet);
  return <section className="sources" aria-label={tr('sources')}>
    {snippets.length ? <Disclosure label={tr('sources')}>
      {snippets.map(item => <p key={item.number} className="muted mb-2">
        <strong>[{item.number}] {item.title}</strong><br />{item.snippet}
      </p>)}
    </Disclosure> : <strong>{tr('sources')}</strong>}
    <div className="flex flex-wrap gap-1.5">
      {links.map(item => <a key={item.number} href={item.url} target="_blank" rel="noopener noreferrer"
        title={`${item.title} · ${item.url}`}>
        <span>{item.number}</span>
        <strong className="max-w-[40%] truncate">{item.siteName}</strong>
        <span className="truncate">{item.title}</span>
        <ArrowUpRight size={13} className="shrink-0" />
      </a>)}
    </div>
  </section>;
}

// Transform parsed text nodes only. Code and link subtrees remain untouched.
function timestamps() {
  type Element = NonNullable<ExtraProps['node']>;
  function visit(parent: Pick<Element, 'children'>) {
    parent.children = parent.children.flatMap((child): Element['children'] => {
      if (child.type === 'element' && !['a', 'pre', 'code'].includes(child.tagName)) visit(child);
      if (child.type !== 'text') return [child];
      return child.value.split(/(\[(?:\d{2}:)?[0-5]\d:[0-5]\d\])/g).map((value, i) => {
        if (i % 2 === 0) return { type: 'text', value };
        const seconds = value.slice(1, -1).split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
        return { type: 'element', tagName: 'button', properties: { value: String(seconds) }, children: [{ type: 'text', value }] };
      });
    });
  }
  return visit;
}

function CodeBlock({ children, node }: ExtraProps & { children?: ReactNode }) {
  const { tr } = useLanguage();
  const code = node?.children[0];
  const classes = code?.type === 'element' ? code.properties.className : undefined;
  const language = Array.isArray(classes) && classes.find(name => typeof name === 'string' && name.startsWith('language-'));
  const block = useRef<HTMLPreElement>(null);
  const [status, setStatus] = useState<'copyCode' | 'copied' | 'copyFailed'>('copyCode');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    if (!block.current) return;
    try {
      await navigator.clipboard.writeText(block.current.textContent.replace(/\n$/, ''));
      setStatus('copied');
    } catch {
      setStatus('copyFailed');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('copyCode'), 2000);
  }
  return <div className="code-block">
    <div className="code-header">
      <span className="code-language">{language ? String(language).slice('language-'.length) : tr('codeLanguageFallback')}</span>
      <button type="button" className="ghost" data-copied={status === 'copied'} onClick={() => void copy()}
        title={tr(status)} aria-live="polite">
        {status === 'copied' ? <Check size={14} /> : <Copy size={14} />}{tr(status)}
      </button>
    </div>
    <pre ref={block}>{children}</pre>
  </div>;
}

export function SummaryBody({ summaryMarkdown, thinkingText, usage, chunkSummaries, target, running, progress, actions,
  toolCalls, citations }: Body) {
  const { tr } = useLanguage();
  const [failed, setFailed] = useState(false);
  async function seek(seconds: number) {
    if (!target) return;
    const ok = await seekVideo({ type: 'seek', ...target, seconds });
    setFailed(!ok);
  }
  return <>
    {!!toolCalls?.length && <ToolTrace steps={toolCalls} />}
    {thinkingText && <Disclosure label={<>
      {tr('reasoning')}
      {running && !summaryMarkdown && <span className="badge pulse" aria-hidden="true">{tr('thinkingLive')}</span>}
    </>}>
      <p className="muted max-h-64 overflow-auto whitespace-pre-wrap text-sm">{thinkingText}</p>
    </Disclosure>}
    {running && !summaryMarkdown && <>
      <p className="muted mt-3 text-sm" role="status">{progress || tr('summarizing')}</p>
      <SummarySkeleton />
    </>}
    {summaryMarkdown && <article className="markdown" aria-label={tr('summary')} aria-busy={!!running}>
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={target ? [timestamps] : []} skipHtml disallowedElements={['img']}
        components={{
          pre: CodeBlock,
          table: ({ children }) => <div className="table-wrapper"><table>{children}</table></div>,
          a: ({ href, children }) => href && /^(https?:|mailto:)/i.test(href)
            ? <a href={href} target="_blank" rel="noreferrer">{children}</a>
            : <span>{children}</span>,
          button: ({ children, value }) => <button className="timestamp" title={tr('playAt', String(children))}
            onClick={() => void seek(Number(value))}>
            <Play size={10} fill="currentColor" aria-hidden="true" />{children}
          </button>,
        }}>
        {summaryMarkdown}
      </Markdown>
      {running && <span className="stream-dot pulse" aria-hidden="true" />}
    </article>}
    {!!citations?.length && <Sources citations={citations} />}
    {failed && <p role="alert">{tr('missingPlayer')}</p>}
    {!!chunkSummaries?.length && <Disclosure label={tr('chunks', chunkSummaries.length)}>
      <ol className="muted list-decimal space-y-2 pl-5">
        {chunkSummaries.map((summary, i) => <li className="whitespace-pre-wrap" key={i}>{summary}</li>)}
      </ol>
    </Disclosure>}
    {(usage || actions) && <footer className="summary-footer">
      {usage && <div role="group" aria-label={tr('usage')} className="muted flex flex-wrap gap-x-2 text-xs">
        <strong aria-hidden="true">{tr('usage')}</strong>
        {usage.inputTokens != null && <span>{tr('input', usage.inputTokens)}</span>}
        {usage.outputTokens != null && <span>{tr('output', usage.outputTokens)}</span>}
        {usage.thinkingTokens != null && <span>{tr('thinking', usage.thinkingTokens)}</span>}
        {usage.totalTokens != null && <span>{tr('total', usage.totalTokens)}</span>}
      </div>}
      {actions}
    </footer>}
  </>;
}
