import { expect, test, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { processAttachment } from '../src/shared/attachments';
import { parseBackup } from '../src/shared/backup';
import { presets } from '../src/shared/templates';
import { IDBFactory } from 'fake-indexeddb';
import { exportHistory, saveTurn } from '../src/shared/history';

test('按 UTF-8 读取代码，保留原始字符数，截断时提示并拒绝超限文件', async () => {
  expect(await processAttachment(new File(['你好'], 'a.tsx'))).toMatchObject({ kind: 'text', text: '你好', charCount: 2 });
  const file = new File(['x'.repeat(100000)], 'app.log');
  expect(await processAttachment(file, 'en')).toMatchObject({
    charCount: 100000, truncated: true, text: expect.stringMatching(/truncated/i),
  });
  await expect(processAttachment(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a.pdf'))).rejects.toThrow(/10 MB/);
  await expect(processAttachment(new File(['x'], 'binary.exe'))).rejects.toThrow(/不支持/);
});

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));

test.each(['png', 'jpeg', 'gif', 'webp'])('压缩 %s 附件，保持比例并完整编码大图', async type => {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2048, height: 4096, close }));
  const drawImage = vi.fn();
  const data = new Uint8Array(200000).fill(255);
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() { return { drawImage }; }
    async convertToBlob(options: ImageEncodeOptions) {
      expect(options.quality).toBe(0.82);
      return { type: options.type, arrayBuffer: async () => data.buffer };
    }
  });
  const image = await processAttachment(new File(['image'], `img.${type}`, { type: `image/${type}` }));
  expect(image.kind).toBe('image');
  if (image.kind !== 'image') throw new Error();
  expect(image.dataUrl).toMatch(/^data:image\/(jpeg|webp);base64,/);
  expect(atob(image.dataUrl.split(',')[1]!)).toBe('\xff'.repeat(200000));
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 768, 1536);
  expect(close).toHaveBeenCalled();
  vi.stubGlobal('indexedDB', new IDBFactory());
  const pasted = await processAttachment(new File(['image'], type === 'jpeg' ? '  ' : '', { type: `image/${type}` }));
  expect(pasted.name).toBe(`pasted-image.${type === 'jpeg' ? 'jpg' : type}`);
  const user = { id: 'q', recordId: 'r', role: 'user' as const, content: '', modelId: 'demo', createdAt: 1 };
  await saveTurn(undefined, { ...user, attachments: [pasted] },
    { ...user, role: 'assistant', id: 'a', content: 'OK', createdAt: 2 }, 'Test');
  const parsed = parseBackup(JSON.stringify({ version: 1, ...await exportHistory(), templates: presets,
    preferences: { outputLanguage: 'English', activeTemplateId: 'brief', activeProfileId: 'default' } }));
  expect(parsed.summaries[0]?.title).toBe(pasted.name);
});

test('PDF 使用扩展内 worker，按页读取文本并区分扫描件和损坏文件', async () => {
  const pdf = await import('pdfjs-dist');
  const file = new File(['%PDF'], 'notes.pdf');
  const destroy = vi.fn();
  const getDocument = vi.mocked(pdf.getDocument);
  function load(pages: string[]) {
    getDocument.mockReturnValueOnce({ destroy, promise: Promise.resolve({
      numPages: pages.length, getPage: async (i: number) => ({
        getTextContent: async () => ({ items: [{ str: pages[i - 1] }] }),
      }),
    }) } as unknown as ReturnType<typeof pdf.getDocument>);
  }
  load(['第一页', '第二页']);
  expect(await processAttachment(file)).toMatchObject({ kind: 'pdf', text: '第一页\n第二页' });
  expect(pdf.GlobalWorkerOptions.workerSrc).toBe(fakeBrowser.runtime.getURL('/pdf.worker.min.mjs'));
  load([' ']);
  await expect(processAttachment(file, 'en')).rejects.toThrow(/screenshot/i);
  expect(destroy).toHaveBeenCalledTimes(2);
  getDocument.mockImplementationOnce(() => { throw new Error('bad data'); });
  await expect(processAttachment(file)).rejects.toThrow(/无法读取 PDF/);
});
