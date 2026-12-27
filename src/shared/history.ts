import type { ChatMessage, SummaryRecord, UiLanguage } from './types';
import { translator } from './i18n';
import { normalizeUrl } from './url';

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, run: (summaries: IDBObjectStore, messages: IDBObjectStore) => Promise<T>) {
  const open = indexedDB.open('lantern-sidepanel', 1);
  open.onupgradeneeded = () => {
    const summaries = open.result.createObjectStore('summaries', { keyPath: 'id' });
    summaries.createIndex('normalizedUrl', 'normalizedUrl');
    summaries.createIndex('updatedAt', 'updatedAt');
    const messages = open.result.createObjectStore('messages', { keyPath: 'id' });
    messages.createIndex('recordId', 'recordId');
  };
  const db = await result(open);
  try {
    const tx = db.transaction(['summaries', 'messages'], mode);
    const completed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('History transaction aborted'));
    });
    const operation = run(tx.objectStore('summaries'), tx.objectStore('messages'));
    const [value] = await Promise.all([operation, completed]);
    return value;
  } finally {
    db.close();
  }
}

async function lookup(store: IDBObjectStore, url: string): Promise<SummaryRecord | undefined> {
  const matches: SummaryRecord[] = await result(store.index('normalizedUrl').getAll(normalizeUrl(url)));
  return matches.find(record => record.recordType === 'page');
}

export function findPage(url: string) {
  return transaction('readonly', store => lookup(store, url));
}

export function getRecord(id: string): Promise<SummaryRecord | undefined> {
  return transaction('readonly', store => result(store.get(id)));
}

type PageInput = Omit<SummaryRecord, 'id' | 'normalizedUrl' | 'domain' | 'createdAt' | 'updatedAt' | 'recordType'>;

export function savePage(input: PageInput) {
  // Lookup and replacement must share the write transaction, even across windows.
  return transaction('readwrite', async (store, messages) => {
    const existing = await lookup(store, input.rawUrl);
    const latest = await result(store.index('updatedAt').openKeyCursor(null, 'prev'));
    const now = Math.max(Date.now(), Number(latest?.key ?? 0) + 1);
    const record: SummaryRecord = {
      ...input, id: existing?.id ?? crypto.randomUUID(), recordType: 'page',
      normalizedUrl: normalizeUrl(input.rawUrl), domain: new URL(input.rawUrl).hostname,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    await result(store.put(record));
    if (existing) await removeMessages(messages, existing.id);
    return record;
  });
}

export function saveSelection(input: Omit<PageInput, 'sourceType'>, language: UiLanguage = 'zh-CN') {
  return transaction('readwrite', async store => {
    const latest = await result(store.index('updatedAt').openKeyCursor(null, 'prev'));
    const now = Math.max(Date.now(), Number(latest?.key ?? 0) + 1);
    const parsed = URL.parse(input.rawUrl);
    const normalizedUrl = parsed && /^https?:$/.test(parsed.protocol) ? normalizeUrl(input.rawUrl) : input.rawUrl;
    const domain = parsed?.hostname || translator(language)('selection');
    const record: SummaryRecord = {
      ...input, id: crypto.randomUUID(), recordType: 'selection', sourceType: 'selection',
      normalizedUrl, domain, createdAt: now, updatedAt: now,
    };
    await result(store.put(record));
    return record;
  });
}

export function listHistory(): Promise<SummaryRecord[]> {
  return transaction('readonly', async store => (await result(store.index('updatedAt').getAll())).reverse());
}

export function historyMessageText() {
  return transaction('readonly', (_, messages) => new Promise<Map<string, string[]>>((resolve, reject) => {
    // Walk one row at a time so the list never retains image payloads or tool thumbnails.
    const text = new Map<string, string[]>();
    const request = messages.openCursor();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return resolve(text);
      const message: ChatMessage = cursor.value;
      const entries = text.get(message.recordId) ?? [];
      entries.push(message.content, ...message.attachments?.map(file => file.name) ?? []);
      text.set(message.recordId, entries);
      cursor.continue();
    };
  }));
}

export function listMessages(recordId: string) {
  return transaction('readonly', async (_, messages) => {
    const rows: ChatMessage[] = await result(messages.index('recordId').getAll(recordId));
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  });
}

export function saveTurn(record: SummaryRecord | undefined, user: ChatMessage, reply: ChatMessage, profileName: string) {
  return transaction('readwrite', async (store, messages) => {
    const id = user.recordId;
    if (reply.recordId !== id || (record && record.id !== id)) throw new Error('Mismatched conversation');
    if (record) {
      const current: SummaryRecord | undefined = await result(store.get(id));
      if (current?.updatedAt !== record.updatedAt) throw new Error('Conversation changed or deleted');
    }
    const latest = await result(store.index('updatedAt').openKeyCursor(null, 'prev'));
    const updatedAt = Math.max(reply.createdAt, Number(latest?.key ?? 0) + 1);
    const saved: SummaryRecord = record ? { ...record, updatedAt } : {
      id, recordType: 'chat', title: (user.content.trim() || user.attachments?.[0]?.name || '').slice(0, 80),
      normalizedUrl: '', rawUrl: '', domain: '', extractedText: '', summaryMarkdown: '', sourceType: 'webpage',
      profileName, modelId: user.modelId, templateId: 'chat', createdAt: user.createdAt, updatedAt,
    };
    if (record) store.put(saved);
    else store.add(saved);
    messages.add(user);
    messages.add(reply);
    return saved;
  });
}

async function removeMessages(messages: IDBObjectStore, id: string) {
  const ids = await result(messages.index('recordId').getAllKeys(id));
  for (const key of ids) messages.delete(key);
}

export function clearMessages(recordId: string) {
  return transaction('readwrite', (_, messages) => removeMessages(messages, recordId));
}

export function deleteRecord(id: string) {
  return transaction('readwrite', async (store, messages) => {
    await removeMessages(messages, id);
    store.delete(id);
  });
}

export interface HistoryData {
  summaries: SummaryRecord[];
  messages: ChatMessage[];
}

export function exportHistory(): Promise<HistoryData> {
  return transaction('readonly', async (store, messages) => {
    const [rows, chat] = await Promise.all([result(store.getAll()), result(messages.getAll())]);
    return { summaries: rows, messages: chat };
  });
}

export function importHistory(data: HistoryData) {
  return transaction('readwrite', async (store, messages) => {
    // Two devices can have different IDs for the same page. Keep local message references valid.
    const ids = new Map<string, string>();
    for (const row of data.summaries) {
      const existing = row.recordType === 'page' ? await lookup(store, row.rawUrl) : undefined;
      const id = existing?.id ?? row.id;
      ids.set(row.id, id);
      if (!existing || row.updatedAt >= existing.updatedAt) store.put({ ...row, id });
    }
    for (const message of data.messages) {
      const recordId = ids.get(message.recordId);
      if (recordId) messages.put({ ...message, recordId });
    }
  });
}
