import type { ChatMessage, SummaryRecord, UiLanguage } from './types';
import { translator } from './i18n';
import { recordTitle } from './labels';

export function stripMarkdownPreview(markdown: string): string {
  let fence = '';
  return markdown.split(/\r?\n/).map(line => {
    // Keep code literal, including comment markers and underscores.
    if (fence) {
      const end = line.trim();
      if (!end.startsWith(fence) || !/^(`+|~+)$/.test(end)) return line;
      fence = '';
      return '';
    }
    const text = line.trim().replace(/^(?:>\s*)+/, '');
    const opening = text.match(/^(`{3,}|~{3,})/);
    if (opening) {
      fence = opening[0];
      return '';
    }
    if (/^(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,}|=+)$/.test(text)) return '';
    // Protect code spans while stripping surrounding emphasis and links.
    const spans: string[] = [];
    return text.replace(/\0/g, '')
      .replace(/`+([^`]+)`+/g, (_, code: string) => `\0${spans.push(code) - 1}\0`)
      .replace(/^(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, '')
      .replace(/^#{1,6}\s+(.*?)(?:\s+#+)?$/, '$1')
      .replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
      .replace(/~~(?=\S)(.*?)~~/g, '$1')
      .replace(/(\*{1,3})(?=\S)(.*?)\1/g, '$2')
      .replace(/(?<![a-zA-Z0-9])(_{1,3})(?=\S)(.*?)\1(?![a-zA-Z0-9])/g, '$2')
      .replace(/\0(\d+)\0/g, (_, index: string) => spans[Number(index)]!);
  }).join(' ').replace(/\s+/g, ' ').trim();
}

export function markdownFilename(record: SummaryRecord, language: UiLanguage) {
  const date = new Date(record.updatedAt);
  const stamp = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('');
  const clean = recordTitle(record, language).replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  // Bound UTF-8 filename length even for four-byte characters.
  let title = Array.from(clean).slice(0, 60).join('').replace(/^[. ]+|[. ]+$/g, '');
  if (!/[\p{L}\p{N}]/u.test(title)) title = 'summary';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(title)) title = `_${title}`;
  return `${title}-${stamp}.md`;
}

export function formatSummaryMarkdown(record: SummaryRecord, messages?: ChatMessage[], language: UiLanguage = 'zh-CN') {
  const time = new Date(record.updatedAt).toLocaleString(language);
  const tr = translator(language);
  const lines = [
    `# ${recordTitle(record, language)}`,
    '',
    tr('markdownSource', record.rawUrl),
    tr('markdownTime', time, record.modelId),
    '',
    record.summaryMarkdown.trim(),
  ];
  if (messages?.length) {
    lines.push('', `## ${tr('conversation')}`, '');
    for (const message of messages) {
      lines.push(`${message.role === 'user' ? '**Q:**' : '**A:**'} ${message.content.trim()}`, '');
    }
    lines.pop();
  }
  return lines.join('\n');
}
