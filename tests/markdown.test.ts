import { expect, test } from 'vitest';
import { formatSummaryMarkdown, stripMarkdownPreview } from '../src/shared/markdown';
import type { ChatMessage, SummaryRecord } from '../src/shared/types';

test('chat and full summary exports keep safe numbered sources beside each answer', () => {
  const chat: SummaryRecord = {
    id: 'c', recordType: 'chat', title: 'Research', rawUrl: '', normalizedUrl: '', domain: '', sourceType: 'webpage',
    summaryMarkdown: '', extractedText: '', templateId: 'chat', profileName: 'Demo', modelId: 'demo', createdAt: 0, updatedAt: 1,
  };
  const user: ChatMessage = { role: 'user', id: 'q', recordId: 'c', createdAt: 0, modelId: 'demo', content: '',
    attachments: [{ kind: 'text', name: 'note.ts', text: 'private', charCount: 7 }] };
  const messages: ChatMessage[] = [user, { ...user, role: 'assistant', id: 'a', content: 'First [1]', citations: [
    { title: 'Docs [A]', url: 'https://docs.example/a(b)' },
    { title: 'Unsafe', url: 'javascript:alert(1)' },
    { title: 'Bad', url: 'data:text/html,hi' },
    { title: 'Userinfo', url: 'https://user:password@docs.example' },
  ] }, { ...user, id: 'q2', content: 'More?' }];
  const md = formatSummaryMarkdown(chat, messages, 'en');
  expect(md).toMatch(/^# Research.*\*\*Q:\*\* note.ts.*First \[1\].*Sources.*More\?/s);
  expect(md).toContain('1. [Docs \\[A\\]](https://docs.example/a%28b%29)');
  expect(md).not.toMatch(/> Source:|Follow-up|private|Unsafe|Bad|Userinfo/);
  const page = { ...chat, recordType: 'page' as const, rawUrl: 'https://page.example/', summaryMarkdown: '摘要' };
  expect(formatSummaryMarkdown(page, messages)).toMatch(/摘要.*追问记录.*参考来源.*docs\.example/s);
  expect(formatSummaryMarkdown(page)).not.toContain('参考来源');
});

test.each([
  ['## 标题 ##\r\n> **重点** 和 *强调*\n> > __粗体__、_斜体_、~~删除~~', '标题 重点 和 强调 粗体、斜体、删除'],
  ['- [x] first\n* second\n+ third\n1. fourth\n2) last', 'first second third fourth last'],
  ['[**Docs**](https://example.org/a_(b)) ![示例](example.png "Image") [03:20]', 'Docs 示例 [03:20]'],
  ['> - **Run `a*b*c`** and ~~*skip*~~ `[example](url)`', 'Run a*b*c and skip [example](url)'],
  ['`a * b` and `snake_case_id`\n```py\n# comment\nprint(x)\n```\n~~~js\nx++\n~~~', 'a * b and snake_case_id # comment print(x) x++'],
  ['\tTitle\n=====\n\n  a   b \n---\n* * *\n___\n\t c  ', 'Title a b c'],
  ['C# uses foo_bar_baz, 2 * 3 > 4', 'C# uses foo_bar_baz, 2 * 3 > 4'],
  ['  \n\t', ''],
])('cleans Markdown previews: %s', (markdown, plain) => {
  expect(stripMarkdownPreview(markdown)).toBe(plain);
});
