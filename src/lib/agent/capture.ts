import { browser } from 'wxt/browser';
import { localizedError } from '../../shared/i18n';
import { resizeImage } from '../../shared/image';
import type { CaptureResponse, PageTarget, UiLanguage } from '../../shared/types';

let lastCapture = -Infinity;

export async function activeTab(target?: PageTarget) {
  return target ? browser.tabs.get(target.tabId) : (await browser.tabs.query({ active: true, currentWindow: true }))[0];
}

export async function captureTab(target: PageTarget | undefined, language: UiLanguage, signal?: AbortSignal): Promise<CaptureResponse> {
  try {
    const tab = await activeTab(target);
    if (!tab?.active || tab.id == null || !tab.url || (target && tab.url !== target.url)) return localizedError('pageChanged', language);
    const url = URL.parse(tab.url);
    if (!url || !/^https?:$/.test(url.protocol) || url.hostname === 'chromewebstore.google.com'
      || (url.hostname === 'chrome.google.com' && /^\/webstore/i.test(url.pathname))
      || (url.hostname === 'microsoftedge.microsoft.com' && /^\/addons/i.test(url.pathname))) {
      return localizedError('captureRestricted', language);
    }
    signal?.throwIfAborted();
    const now = performance.now();
    if (now - lastCapture < 500) return localizedError('captureThrottled', language);
    lastCapture = now;
    const dataUrl = await browser.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 80 });
    signal?.throwIfAborted();
    const current = await browser.tabs.get(tab.id);
    if (!current.active || current.url !== tab.url) return localizedError('pageChanged', language);
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return { dataUrl };
    const blob = await (await fetch(dataUrl, { signal })).blob();
    const image = await resizeImage(blob);
    signal?.throwIfAborted();
    return { dataUrl: image, thumbnail: await resizeImage(blob, 240) };
  } catch {
    signal?.throwIfAborted();
    return localizedError('captureFailed', language);
  }
}
