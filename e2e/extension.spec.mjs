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
const snippet = 'const sensors = 30; // Measurements collected at five-minute intervals';
const fence = `\`\`\`js\n${snippet}\n\`\`\``;

function mockServer() {
  const finish = Promise.withResolvers();
  const server = createServer(async (req, res) => {
    if (req.url === '/article') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(article);
      return;
    }
    if (req.method !== 'POST' || !['/v1/chat/completions', '/v1/err/chat/completions'].includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    let body = '';
    for await (const chunk of req.setEncoding('utf8')) body += chunk;
    const { messages, stream, model } = JSON.parse(body);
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

async function configure(page, origin, base) {
  await page.goto(`${origin}/options.html`);
  const tabs = page.getByRole('tablist');
  const section = name => page.getByRole('tab', { name }).click();
  const checkWidth = async () => {
    expect(await page.getByRole('tabpanel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  };
  await expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
  await expect(page.getByRole('heading', { name: '模型设置' })).toBeVisible();
  await checkWidth();
  await section('外观与数据备份');
  const language = page.getByRole('combobox', { name: /界面语言|Interface language/ });
  await expect(language).toHaveText('简体中文');
  await language.click();
  await page.getByRole('option', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Model settings' })).toBeVisible();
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
  await section('Model Profiles');
  await page.getByRole('button', { name: 'Ollama (local)' }).click();
  await checkWidth();
  await page.setViewportSize({ width: 1280, height: 900 });
  const url = page.getByLabel('Base URL');
  await expect(url).toHaveValue('http://localhost:11434/v1');
  await expect(page.getByLabel('API Key', { exact: true })).toHaveValue('');
  const probe = page.getByRole('button', { name: 'Test Connection' });
  await url.fill(`${base}/v1/err`);
  await probe.click();
  await expect(page.getByRole('alert')).toContainText('Model not found. Check the Model ID and access permissions.');
  await expect(page.locator('body')).not.toContainText(secret);
  await url.fill(`${base}/v1`);
  await probe.click();
  await expect(page.getByRole('status')).toHaveText(/Connected · \d+ ms/);
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved')).toBeVisible();
}

test('MV3: configure Ollama, stream an article summary and export it from history', async () => {
  const extension = resolve('.output/chrome-mv3');
  const profile = await mkdtemp(join(tmpdir(), 'summarizer-'));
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
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).hostname;
    expect(id).toMatch(/^[a-p]{32}$/);
    const origin = `chrome-extension://${id}`;
    const panel = await context.newPage();
    await configure(panel, origin, base);
    await panel.setViewportSize({ width: 360, height: 640 });
    await panel.emulateMedia({ reducedMotion: 'reduce' });
    await panel.goto(`${origin}/sidepanel.html`);
    const model = panel.getByRole('combobox', { name: 'Current model' });
    const template = panel.getByRole('combobox', { name: 'Prompt template' });
    await template.click();
    await panel.getByRole('option', { name: 'In-Depth' }).click();
    await expect(template).toHaveText('In-Depth');
    expect((await template.boundingBox()).y).toBe((await model.boundingBox()).y);

    // Keep the article active for tabs.query; dispatch without activating the panel tab.
    const page = await context.newPage();
    await page.goto(`${base}/article`);
    await page.bringToFront();
    await expect(panel.getByRole('heading', { name: title })).toBeVisible();
    const button = name => panel.getByRole('button', { name, exact: true });
    await button('Start summary').dispatchEvent('click');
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
    await button('Video').click();
    await expect(panel.getByText('No matching entries')).toBeVisible();
    await expect(button(title)).toHaveCount(0);
    await button('Webpage').click();
    await button(title).click();
    await composer.fill('First line\nSecond line\nThird line\nFourth line\nFifth line');
    await expect.poll(() => composer.evaluate(el => el.clientHeight)).toBeGreaterThan(90);
    expect(await composer.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await composer.fill('What did the sensors measure?');
    await composer.press('Enter');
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
    expect(download.suggestedFilename()).toMatch(/^Measuring City Heat A Field Study-\d{8}\.md$/);
    const markdown = await readFile(await download.path(), 'utf8');
    expect(markdown).toContain(`${base}/article`);
    expect(markdown).toContain(fence);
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
});
