import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, expect, test, vi } from 'vitest';
import { parseBackup } from '../src/shared/backup';
import { clearMessages, deleteRecord, exportHistory, findPage, importHistory, listHistory, listMessages, savePage, saveSelection, saveTurn } from '../src/shared/history';
import type { ChatMessage } from '../src/shared/types';
import { presets } from '../src/shared/templates';
import { normalizeUrl } from '../src/shared/url';

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); });

test('独立对话与首轮消息一起保存，附件、工具和引用可备份恢复且不占用网页缓存', async () => {
  const user: ChatMessage = { id: 'q', recordId: 'r', role: 'user', content: '', modelId: 'demo', createdAt: 1,
    attachments: [{ kind: 'text', name: 'notes.md', text: '笔记', charCount: 2 }] };
  const reply: ChatMessage = { id: 'a', recordId: 'r', role: 'assistant', content: '回答', modelId: 'demo', createdAt: 2,
    toolCalls: [{ id: 'c', name: 'web_search', argumentsSummary: '笔记', status: 'success', durationMs: 10, resultSummary: '来源' }],
    citations: [{ title: '来源', url: 'https://example.org/' }] };
  const record = await saveTurn(undefined, user, reply, '模型');
  expect(await indexedDB.databases()).toEqual([{ name: 'lantern-sidepanel', version: 1 }]);
  expect(record).toMatchObject({ recordType: 'chat', title: 'notes.md', normalizedUrl: '', rawUrl: '', domain: '',
    extractedText: '', summaryMarkdown: '' });
  const parsed = parseBackup(JSON.stringify({ version: 1, ...await exportHistory(), templates: presets,
    preferences: { outputLanguage: '简体中文', activeTemplateId: 'brief', activeProfileId: 'default' } }));
  await deleteRecord(record.id);
  await importHistory(parsed);
  expect(await listHistory()).toEqual([record]);
  expect(await listMessages(record.id)).toEqual([user, reply]);
  const url = 'https://example.org/';
  await importHistory({ summaries: [{ ...record, normalizedUrl: url, rawUrl: url }], messages: [] });
  expect(await findPage(url)).toBeUndefined();
});

test('问答按轮次保存，跳过无关联的导入消息，清空或覆盖只影响对应记录', async () => {
  const input = {
    rawUrl: 'https://a.example/', title: '城市', sourceType: 'webpage' as const, extractedText: '正文',
    summaryMarkdown: '摘要', profileName: '阅读', modelId: 'demo', templateId: 'brief',
  };
  const a = await savePage(input);
  const b = await savePage({ ...input, rawUrl: 'https://b.example/' });
  const q = { id: 'q', recordId: a.id, role: 'user' as const, modelId: 'demo', content: '问题', createdAt: 1 };
  const reply = { ...q, id: 'a', role: 'assistant' as const, content: '答案', createdAt: 2 };
  await saveTurn(a, q, reply, input.profileName);
  const savedB = await saveTurn(b, { ...q, id: 'other', recordId: b.id },
    { ...reply, id: 'other-reply', recordId: b.id }, input.profileName);
  await importHistory({ summaries: [], messages: [{ ...q, id: 'orphan', recordId: 'missing' }] });
  expect((await exportHistory()).messages).toHaveLength(4);
  await clearMessages(b.id);
  expect(await listMessages(b.id)).toEqual([]);
  expect(await listMessages(a.id)).toEqual([q, reply]);
  expect(await findPage(b.rawUrl)).toEqual(savedB);
  await savePage({ ...input, summaryMarkdown: '更新' });
  expect(await listMessages(a.id)).toEqual([]);
  expect(await findPage(a.rawUrl)).toMatchObject({ id: a.id, summaryMarkdown: '更新' });
});

test('追踪参数与锚点不分裂缓存，路由、视频和分 P 保持独立', async () => {
  const url = 'https://docs.example/read?utm_source=x&spm=2&spm_id_from=x&fbclid=x&gclid=x&vd_source=y&share_source=z&share_medium=x&id=3#top';
  expect(normalizeUrl(url)).toBe('https://docs.example/read?id=3');
  expect(normalizeUrl('https://app.example/#/article/2')).toBe('https://app.example/#/article/2');
  expect(normalizeUrl('https://m.youtube.com/watch?utm_campaign=x&v=abc')).toContain('?v=abc');
  expect(normalizeUrl('https://www.youtube.com/watch?v=a&t=11')).not.toBe(normalizeUrl('https://www.youtube.com/watch?v=b'));
  const rawUrl = 'https://www.bilibili.com/video/BV123';
  const input = {
    rawUrl, title: '湖泊', sourceType: 'bilibili' as const, extractedText: '原文', summaryMarkdown: '第一版',
    profileName: '阅读', modelId: 'demo', templateId: 'brief',
  };
  const first = await savePage(input);
  await savePage({ ...input, rawUrl: `${rawUrl}?p=1&spm=xy`, summaryMarkdown: '第二版' });
  expect(await findPage(rawUrl)).toMatchObject({ id: first.id, createdAt: first.createdAt, summaryMarkdown: '第二版' });
  expect(await findPage(`${rawUrl}?p=2`)).toBeUndefined();
  await savePage({ ...input, rawUrl: `${rawUrl}?p=2`, title: '河流' });
  expect((await listHistory()).map(r => r.title)).toEqual(['河流', '湖泊']);
  await deleteRecord(first.id);
  expect(await findPage(rawUrl)).toBeUndefined();
  expect(await listHistory()).toHaveLength(1);
});

test('不同窗口并发写入同一 URL 时只保留一条整页记录', async () => {
  const rawUrl = 'https://news.example/read?id=5';
  const input = {
    rawUrl, title: '城市', sourceType: 'webpage' as const, extractedText: '正文', summaryMarkdown: '摘要',
    profileName: '阅读', modelId: 'demo', templateId: 'brief',
  };
  const [a, b] = await Promise.all([savePage(input), savePage({ ...input, rawUrl: `${rawUrl}&utm_source=link` })]);
  expect(a.id).toBe(b.id);
  expect(await listHistory()).toHaveLength(1);
});

test('非 HTTP 来源的划词记录导出后可正常解析并重新导入', async () => {
  await saveSelection({
    rawUrl: 'file:///C:/notes/sample.pdf', title: '本地笔记', extractedText: '本地划词正文',
    summaryMarkdown: '划词结论', profileName: '默认', modelId: 'demo', templateId: 'brief',
  });
  const exported = await exportHistory();
  const parsed = parseBackup(JSON.stringify({
    version: 1, ...exported, templates: presets,
    preferences: { outputLanguage: '简体中文', activeTemplateId: 'brief', activeProfileId: 'default', theme: 'dark' },
  }));
  expect(parsed.summaries).toHaveLength(1);
  expect(parsed.summaries[0]).toMatchObject({ recordType: 'selection', rawUrl: 'file:///C:/notes/sample.pdf', domain: '划词片段' });
});
