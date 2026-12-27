import { webUrl } from './url';
import type { ChatMessage, Citation, SummaryRecord, UiLanguage } from './types';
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
  // Leave room for the prefix and date within 255 bytes even for four-byte characters.
  let title = Array.from(clean).slice(0, 56).join('').replace(/^[. ]+|[. ]+$/g, '');
  if (!/[\p{L}\p{N}]/u.test(title)) title = 'summary';
  return `lantern-sidepanel-${title}-${stamp}.md`;
}

export function safeCitations(citations: Citation[] = []) {
  return citations.flatMap((item, index) => {
    if (!webUrl(item.url)) return [];
    const url = new URL(item.url);
    return [{ ...item, number: index + 1, siteName: item.siteName || url.hostname, title: item.title || url.hostname }];
  });
}

function linkLabel(text: string) {
  return text.replace(/\s+/g, ' ').replace(/[\\[\]<>`*_]/g, '\\$&');
}

export function formatSummaryMarkdown(record: SummaryRecord, messages?: ChatMessage[], language: UiLanguage = 'zh-CN') {
  const time = new Date(record.updatedAt).toLocaleString(language);
  const tr = translator(language);
  const chat = record.recordType === 'chat';
  const lines = [`# ${recordTitle(record, language)}`, ''];
  if (!chat) lines.push(tr('markdownSource', record.rawUrl));
  lines.push(tr('markdownTime', time, record.modelId));
  if (!chat) lines.push('', record.summaryMarkdown.trim());
  if (messages?.length) {
    if (!chat) lines.push('', `## ${tr('conversation')}`);
    for (const message of messages) {
      if (message.role === 'user') {
        const text = message.content.trim() || message.attachments?.map(file => linkLabel(file.name)).join(', ') || '';
        lines.push('', `**Q:** ${text}`);
        continue;
      }
      lines.push('', `**A:** ${message.content.trim()}`);
      const citations = safeCitations(message.citations);
      if (citations.length) lines.push('', `**${tr('sources')}**`, '');
      for (const { number, title, url } of citations) {
        const href = new URL(url).href.replaceAll('(', '%28').replaceAll(')', '%29');
        lines.push(`${number}. [${linkLabel(title)}](${href})`);
      }
    }
  }
  return lines.join('\n');
}
