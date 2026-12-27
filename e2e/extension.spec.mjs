import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect, test } from '@playwright/test';

const title = 'Measuring City Heat? A Field Study*';
const evidence = 'Thirty sensors recorded temperatures every five minutes';
const article = `<!doctype html><html lang="en"><title>${title}</title>
  <nav>Unrelated navigation</nav><main><article><h1>${title}</h1>
  <p>${evidence} during the warmest week of July. Researchers placed the instruments
  at the same height along two parallel streets, one lined with mature trees and the
  other surrounded by open parking lots. Each morning they checked the readings.</p>
  <p>By midafternoon the shaded street was consistently cooler. The difference was
  greatest near the school entrance, where a continuous canopy protected the pavement
  for several hours. The team compared readings from the same minute to account for clouds.</p>
  <p>Next summer the city will repeat the experiment after planting new trees.
  Residents can use the public measurements to plan walking routes on hot days,
  and planners can identify which crossings still need additional shade.</p>
  </article></main></html>`;
const secret = 'SENSITIVE_RAW_UPSTREAM_LEAK_TOKEN';
const searchKey = 'local-search-fixture';
const snippet = 'const sensors = 30; // Measurements collected at five-minute intervals';
const fence = `\`\`\`js\n${snippet}\n\`\`\``;

function mockServer() {
  const finish = Promise.withResolvers();
  const server = createServer(async (req, res) => {
    if (req.url === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    if (req.url === '/article') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(article);
      return;
    }
    if (req.method !== 'POST' || !['/search', '/v1/chat/completions', '/v1/err/chat/completions'].includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    let body = '';
    for await (const chunk of req.setEncoding('utf8')) body += chunk;
    const { messages, stream, model, query } = JSON.parse(body);
    if (req.url === '/search') {
      if (req.headers.authorization !== `Bearer ${searchKey}` || !query) return res.writeHead(403).end();
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
        results: [{ title, content: evidence, url: `http://${req.headers.host}/article` }],
      }));
      return;
    }
    if (req.headers.authorization !== undefined || !stream || model !== 'llama3.2') {
      res.writeHead(403).end();
      return;
    }
    if (req.url === '/v1/err/chat/completions') {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({
        error: { code: 'model_not_found', message: secret },
      }));
      return;
    }
    const probe = messages.length === 1 && messages[0].content === 'Reply OK';
    if (!probe && !messages.some(m => m.content.includes(evidence))) {
      res.writeHead(422).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const send = content => res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
    if (probe) send('OK');
    else {
      send('## Heat survey\n\n');
      // Prove that the first delta is rendered before the stream finishes.
      await finish.promise;
      send(fence);
      send('\n\n| Location | Temperature | Time | Instrument | Sample |\n|---|---|---|---|---|\n| School | 27 | 12:00 | Sensor | 1 |');
    }
    res.end('data: [DONE]\n\n');
  });
  return { server, finish: finish.resolve };
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

async function onboard(page, origin, base, skipSearch) {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(`${origin}/sidepanel.html`);
  await expect(page).toHaveTitle('LanternSidePanel');
  await expect(page.getByRole('heading', { name: '连接你的模型' })).toBeVisible();
  await expect(page.getByText('1 / 2')).toBeVisible();
  await button(page, 'Ollama（本地）').click();
  await expect(page.getByLabel('Model ID')).toHaveValue('llama3.2');
  await page.getByLabel('Base URL').fill(`${base}/v1`);
  await button(page, '测试连接').click();
  await expect(page.getByRole('status')).toHaveText(/连接成功 · \d+ ms/);
  await button(page, '保存并继续').click();
  await expect(page.getByRole('heading', { name: '配置联网搜索（可选）' })).toBeVisible();
  await expect(page.getByText('2 / 2')).toBeVisible();
  await expect(page.getByLabel('API Key')).toHaveValue('');
  await button(page, 'Bing').click();
  await expect(page.getByLabel('API Key')).toHaveCount(0);
  await button(page, skipSearch ? '跳过' : '保存并完成').click();
  const input = page.getByRole('textbox', { name: '输入消息' });
  await expect(input).toBeVisible();
  await expect(page.getByText('Enter 发送，Shift + Enter 换行')).toBeVisible();
  await page.reload();
  await expect(input).toBeVisible();
  await button(page, '搜索引擎').click();
  await expect(button(page, skipSearch ? '模型原生搜索' : 'Bing')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
}

async function configure(page, origin, base) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${origin}/options.html`);
  const tabs = page.getByRole('tablist');
  const section = name => page.getByRole('tab', { name }).click();
  const checkWidth = async () => {
    expect(await page.getByRole('tabpanel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  };
  await expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
  await expect(page).toHaveTitle('LanternSidePanel 设置');
  await expect(page.getByRole('heading', { name: '模型设置' })).toBeVisible();
  await checkWidth();
  await section('外观与数据备份');
  const language = page.getByRole('combobox', { name: /界面语言|Interface language/ });
  await expect(language).toHaveText('简体中文');
  await language.click();
  await page.getByRole('option', { name: 'English' }).click();
  await expect(page).toHaveTitle('LanternSidePanel Settings');
  await expect(page.getByRole('heading', { name: 'Model settings' })).toBeVisible();
  const shortcut = page.getByRole('combobox', { name: 'Send Shortcut' });
  await expect(shortcut).toHaveText('Enter to send');
  await shortcut.click();
  await page.getByRole('option', { name: 'Shift+Enter to send' }).click();
  await expect(shortcut).toHaveText('Shift+Enter to send');
  await page.setViewportSize({ width: 360, height: 720 });
  await expect(tabs).toHaveAttribute('aria-orientation', 'horizontal');
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await checkWidth();
  await page.getByRole('button', { name: 'Light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'System' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'system');
  await section('Prompt Templates');
  await expect(page.getByLabel('Template name')).toHaveValue('Simple');
  await checkWidth();
  await section('Web Search');
  const search = page.getByRole('tabpanel');
  const presets = search.getByRole('group', { name: 'Search presets' });
  await expect(presets.getByRole('button')).toHaveCount(10);
  await button(presets, 'Tavily').click();
  await checkWidth();
  await search.getByLabel('Provider name').fill('Local research');
  await search.getByLabel('Base URL').fill(base);
  const key = search.getByLabel('API Key');
  await key.fill(searchKey);
  const testSearch = async () => {
    await button(search, 'Test Search').click();
    await expect(search.getByRole('status')).toHaveText(/Search complete · Results: 1 · \d+ ms/);
  };
  await testSearch();
  await button(search, 'Save settings').click();
  await expect(search.getByRole('status')).toHaveText('Settings saved');
  await expect(key).toHaveValue('');
  await button(search, 'Set as default').click();
  const active = search.getByRole('button', { name: /Local research.*Default search.*Key saved/ });
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await section('Web Search');
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  await expect(search.getByLabel('Base URL')).toHaveValue(base);
  await expect(key).toHaveValue('');
  await testSearch();
  await section('Appearance & Data Backup');
  await expect(shortcut).toHaveText('Shift+Enter to send');
  const backup = page.waitForEvent('download');
  await button(page, 'Export backup').click();
  const download = await backup;
  expect(download.suggestedFilename()).toMatch(/^lantern-sidepanel-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const json = await readFile(await download.path(), 'utf8');
  expect(json).not.toContain(searchKey);
  expect(JSON.parse(json)).toMatchObject({
    searchProviders: [{ name: 'Local research', type: 'tavily', baseUrl: base }],
    preferences: { sendShortcut: 'shift-enter' },
  });
  await section('Model Profiles');
  await page.getByRole('button', { name: 'Ollama (local)' }).click();
  await checkWidth();
  await page.setViewportSize({ width: 1280, height: 900 });
  const models = page.getByRole('tabpanel');
  const url = models.getByLabel('Base URL');
  await expect(url).toHaveValue('http://localhost:11434/v1');
  await expect(models.getByLabel('API Key', { exact: true })).toHaveValue('');
  const probe = page.getByRole('button', { name: 'Test Connection' });
  await url.fill(`${base}/v1/err`);
  await probe.click();
  await expect(page.getByRole('alert')).toContainText('Model not found. Check the Model ID and access permissions.');
  await expect(page.locator('body')).not.toContainText(secret);
  await url.fill(`${base}/v1`);
  await probe.click();
  await expect(page.getByRole('status')).toHaveText(/Connected · \d+ ms/);
  await page.getByLabel('Model name').fill('Second model');
  await page.getByLabel('Model ID').fill('llama3.2-alt');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(models.getByText('Settings saved')).toBeVisible();
}

async function checkComposer(panel, origin) {
  const click = name => button(panel, name).click();
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText(/^(Good (morning|afternoon|evening)|Up late)/);
  await expect(panel.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await expect(panel.getByText('Shift + Enter to send, Enter for a new line')).toBeVisible();
  const model = button(panel, 'Current model');
  await model.click();
  await expect(button(panel, 'Ollama')).toHaveAttribute('aria-pressed', 'true');
  await click('Second model');
  await expect(model).toContainText('llama3.2-alt');
  await model.click();
  await click('Ollama');
  await expect(model).not.toContainText('llama3.2-alt');
  await model.click();
  await expect(button(panel, 'Auto')).toHaveAttribute('aria-pressed', 'true');
  for (const level of ['Off', 'Minimal', 'Low', 'Medium', 'High', 'Extra high']) {
    await expect(button(panel, level)).toHaveAttribute('aria-pressed', 'false');
  }
  await click('High');
  await expect(model).toContainText('High');
  const toggle = button(panel, 'Web Search');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await click('Search engine');
  await expect(button(panel, 'Local research')).toHaveAttribute('aria-pressed', 'true');
  for (const engine of ['DuckDuckGo', 'Model-native search', 'Local research']) {
    await click(engine);
    await click('Search engine');
    await expect(button(panel, engine)).toHaveAttribute('aria-pressed', 'true');
  }
  await panel.keyboard.press('Escape');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await click('Prompt template');
  await expect(button(panel, 'Simple')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(panel, 'Video Timeline')).toBeVisible();
  await click('In-Depth');
  await click('Prompt template');
  await expect(button(panel, 'In-Depth')).toHaveAttribute('aria-pressed', 'true');
  await panel.keyboard.press('Escape');

  // Print an actual text PDF locally so the extension has to load and run PDF.js.
  const print = await panel.context().newPage();
  await print.setContent('<p>Lantern</p>');
  const buffer = await print.pdf();
  await print.close();
  await panel.bringToFront();
  await click('Add attachment');
  await expect(button(panel, 'Attach Current Page')).toBeVisible();
  await expect(button(panel, 'Capture Current Page')).toBeVisible();
  const picker = panel.waitForEvent('filechooser');
  await click('Upload an image or file');
  const worker = panel.waitForEvent('worker', { timeout: 5000 });
  await (await picker).setFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer });
  expect((await worker).url()).toBe(`${origin}/pdf.worker.min.mjs`);
  await expect(panel.getByText('7 characters')).toBeVisible();
  await expect(button(panel, 'Send')).toBeEnabled();
  await click('Remove sample.pdf');
  await expect(button(panel, 'Send')).toBeDisabled();
}

async function monitorErrors(context) {
  const errors = [];
  context.on('weberror', event => errors.push(event.error().stack ?? event.error().message));
  context.on('console', msg => {
    if (msg.type() === 'error' || /content security policy|\bCSP\b/i.test(msg.text())) {
      errors.push(`${msg.location().url}: ${msg.text()}`);
    }
  });
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      console.error(`CSP: ${event.effectiveDirective} blocked ${event.blockedURI}`);
    });
  });
  return errors;
}

for (const target of ['chrome', 'edge']) {
  test(`${target} MV3: onboarding, search, composer, PDF worker and summary history`, async () => {
    await runExtension(target);
  });
}

async function runExtension(target) {
  const extension = resolve(`.output/${target}-mv3`);
  const profile = await mkdtemp(join(tmpdir(), 'lantern-sidepanel-'));
  const { server, finish } = mockServer();
  let context;
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', headless: true, acceptDownloads: true,
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    });
    const errors = await monitorErrors(context);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    expect(await worker.evaluate(() => chrome.runtime.getManifest())).toMatchObject({
      manifest_version: 3, name: 'LanternSidePanel',
    });
    const id = new URL(worker.url()).hostname;
    expect(id).toMatch(/^[a-p]{32}$/);
    const origin = `chrome-extension://${id}`;
    const panel = await context.newPage();
    await panel.emulateMedia({ reducedMotion: 'reduce' });
    await test.step('First run', () => onboard(panel, origin, base, target === 'chrome'));
    await test.step('Options and persistence', () => configure(panel, origin, base));
    await panel.setViewportSize({ width: 360, height: 640 });
    await panel.goto(`${origin}/sidepanel.html`);
    await test.step('Agent start and integrated composer', () => checkComposer(panel, origin));
    const button = name => panel.getByRole('button', { name, exact: true });

    // Keep the article active for tabs.query; dispatch without activating the panel tab.
    const page = await context.newPage();
    await page.goto(`${base}/article`);
    await page.bringToFront();
    await expect(button(`${new URL(base).hostname} · ${title} · View or edit source`)).toContainText(title);
    await expect(button('Simple Summary')).toBeVisible();
    await expect(button('Analyze Screenshot')).toBeVisible();
    await button('Add attachment').dispatchEvent('click');
    await button('Attach Current Page').dispatchEvent('click');
    await button(`Remove ${title}`).dispatchEvent('click');
    await button('Add attachment').dispatchEvent('click');
    await button('Capture Current Page').dispatchEvent('click');
    await expect(panel.getByRole('img', { name: 'Page screenshot' })).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    await button('Remove Page screenshot').dispatchEvent('click');
    await button('Deep Analysis').dispatchEvent('click');
    await expect(panel.getByRole('heading', { name: 'Heat survey' })).toBeVisible();
    const summary = panel.getByRole('article', { name: 'Page summary' });
    await expect(summary).toHaveAttribute('aria-busy', 'true');
    expect(await summary.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    finish();
    await expect(panel.locator('article pre code')).toHaveText(snippet);
    await expect(button('Download Markdown')).toBeVisible();
    const composer = panel.getByRole('textbox', { name: 'Follow-up question' });
    await expect(composer).toBeVisible();
    for (const [width, colorScheme] of [[360, 'light'], [420, 'dark']]) {
      await panel.setViewportSize({ width, height: 640 });
      await panel.emulateMedia({ colorScheme });
      await expect(panel.locator('html')).toHaveAttribute('data-theme', colorScheme);
      const main = panel.getByRole('main');
      await expect(main).toBeVisible();
      expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await panel.getByRole('table').evaluate(el => el.parentElement.scrollWidth > el.parentElement.clientWidth)).toBe(true);
      expect((await composer.boundingBox()).height).toBeLessThanOrEqual(42);
    }
    await button('History').dispatchEvent('click');
    await panel.bringToFront();
    await expect(button(title)).toBeVisible();
    await expect(button(title)).toContainText(`Heat survey ${snippet}`);
    await expect(button(title)).not.toContainText(/##|```/);
    await button('Chats').click();
    await expect(panel.getByText('No matching entries')).toBeVisible();
    await expect(button(title)).toHaveCount(0);
    await button('Summaries').click();
    await button(title).click();
    await composer.fill('First line\nSecond line\nThird line\nFourth line\nFifth line');
    await expect.poll(() => composer.evaluate(el => el.clientHeight)).toBeGreaterThan(90);
    expect(await composer.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await composer.fill('What did the sensors measure?');
    await composer.press('Enter');
    await expect(composer).toHaveValue('What did the sensors measure?\n');
    await composer.press('Shift+Enter');
    await expect(button('Clear conversation')).toBeVisible();
    await panel.getByRole('main').evaluate(el => { el.scrollTop = 0; });
    await button('Scroll to bottom').click();
    await expect.poll(() => panel.getByRole('main').evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2);

    await panel.locator('article pre').first().hover();
    await button('Copy code').first().click();
    await expect(button('Copied')).toBeVisible();
    const pending = panel.waitForEvent('download');
    await button('Download Markdown').click();
    const download = await pending;
    expect(download.suggestedFilename()).toMatch(/^lantern-sidepanel-Measuring City Heat A Field Study-\d{8}\.md$/);
    const markdown = await readFile(await download.path(), 'utf8');
    expect(markdown).toContain(`${base}/article`);
    expect(markdown).toContain(fence);
    expect(await panel.evaluate(() => indexedDB.databases())).toEqual([{ name: 'lantern-sidepanel', version: 1 }]);
    expect(errors, 'Uncaught errors, console errors and CSP violations').toEqual([]);
  } finally {
    finish();
    server.close();
    server.closeAllConnections();
    try {
      await context?.close();
    } finally {
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}
