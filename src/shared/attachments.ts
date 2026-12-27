import { browser } from 'wxt/browser';
import { resizeImage } from './image';
import { translator } from './i18n';
import type { MessageAttachment, UiLanguage } from './types';

const textFile = /\.(txt|md|mdx|jsonl?|csv|tsv|xml|ya?ml|log|tsx?|jsx?|mjs|cjs|py|go|rs|java|c|cpp|cc|h|hpp|cs|css|scss|html?|sql|sh|rb|php|swift|kt|vue|svelte|toml|ini|r)$/i;
export const maxAttachmentChars = 60_000;

async function bytes(file: File) {
  if (file.arrayBuffer) return file.arrayBuffer();
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(file);
  });
}

async function pdfText(file: File) {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = browser.runtime.getURL('/pdf.worker.min.mjs');
  const task = pdf.getDocument({ data: new Uint8Array(await bytes(file)), useWasm: false, useWorkerFetch: false });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      pages.push(items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join(' ').trim());
    }
    return pages.join('\n').trim();
  } finally {
    await task.destroy();
  }
}

export async function processAttachment(file: File, language: UiLanguage = 'zh-CN'): Promise<MessageAttachment> {
  const tr = translator(language);
  if (file.size > 10 * 1024 * 1024) throw new Error(tr('fileTooLarge'));
  if (/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
    const dataUrl = await resizeImage(file, 1536, file.type === 'image/jpeg' ? file.type : 'image/webp')
      .catch(() => { throw new Error(tr('imageFailed')); });
    const name = file.name.trim() || `pasted-image.${file.type === 'image/jpeg' ? 'jpg' : file.type.slice(6)}`;
    return { kind: 'image', name, mimeType: dataUrl.slice(5, dataUrl.indexOf(';')), dataUrl };
  }
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!pdf && !textFile.test(file.name) && !file.type.startsWith('text/')) throw new Error(tr('unsupportedFile'));
  const content = pdf ? await pdfText(file).catch(() => { throw new Error(tr('pdfFailed')); })
    : new TextDecoder().decode(await bytes(file));
  if (pdf && !content) throw new Error(tr('scannedPdf'));
  const truncated = content.length > maxAttachmentChars;
  const text = truncated ? `${content.slice(0, maxAttachmentChars)}\n${tr('attachmentTruncated')}` : content;
  return { kind: pdf ? 'pdf' : 'text', name: file.name, text, charCount: content.length, truncated };
}
