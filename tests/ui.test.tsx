import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { AutoGrowTextarea, ConfirmDialog, MotionRoot, PillSelect, SelectField } from '../src/components/ui';
import { Composer } from '../entrypoints/sidepanel/Composer';
import { StartView } from '../entrypoints/sidepanel/StartView';
import { SummaryBody } from '../entrypoints/sidepanel/SummaryBody';
import { UserBubble } from '../entrypoints/sidepanel/UserBubble';
import { newProfile } from '../src/shared/profiles';
import { Language } from '../src/shared/useSettings';
import { presetsFor } from '../src/shared/templates';
import type { PublicSettings } from '../src/shared/types';

afterEach(cleanup);
afterEach(() => { vi.useRealTimers(); });

test.each([
  [2, '夜深了，想聊点什么？', /Up late/],
  [9, '早上好，今天想聊点什么？', /morning/],
  [14, '下午好，想一起看看什么？', /afternoon/],
  [20, '晚上好，今天过得怎么样？', /evening/],
] as const)('greeting at %i is localized in the start view', (hour, zh, en) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 0, 1, hour));
  const view = <StartView title="" url="chrome://settings" onSummary={() => {}} onCapture={() => {}}>{null}</StartView>;
  const { rerender } = render(view);
  expect(screen.getByRole('heading').textContent).toBe(zh);
  rerender(<Language value="en">{view}</Language>);
  expect(screen.getByRole('heading').textContent).toMatch(en);
});

function renderComposer() {
  const profile = { ...newProfile('openai-compatible', 'en'), id: 'default', hasApiKey: true };
  const settings: PublicSettings = {
    profile, profiles: [profile], activeProfileId: profile.id, searchProviders: [], activeSearchProviderId: 'native',
    templates: presetsFor('en'), activeTemplateId: 'brief', sendShortcut: 'shift-enter',
    theme: 'system', uiLanguage: 'en', outputLanguage: 'English',
  };
  const submit = vi.fn(() => true);
  render(<MotionRoot><Language value="en">
    <Composer settings={settings} mutate={async () => settings} dock={document.body} followUp={false}
      disabled={false} running={false} onSubmit={submit} onStop={() => {}} />
  </Language></MotionRoot>);
  return { submit, input: screen.getByRole('textbox') };
}

test('composer pastes an image, removes it, drops code and sends only the remaining attachments', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 32, height: 64, close() {} }));
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() { return { drawImage() {} }; }
    async convertToBlob() { return { type: 'image/webp', arrayBuffer: async () => Uint8Array.of(97).buffer }; }
  });
  const { input, submit } = renderComposer();
  const paste = new File(['png'], 'chart.png', { type: 'image/png' });
  expect(fireEvent.paste(input, { clipboardData: { files: [paste] } })).toBe(false);
  expect((await screen.findByRole('img', { name: 'chart.png' })).getAttribute('src')).toMatch(/^data:image\/webp/);
  fireEvent.click(screen.getByRole('button', { name: 'Remove chart.png' }));
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.drop(input, { dataTransfer: { files: [new File(['demo'], 'demo.ts')] } });
  await screen.findByText('4 characters');
  expect(screen.getByText('Shift + Enter to send, Enter for a new line')).toBeTruthy();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({
    attachments: [{ kind: 'text', name: 'demo.ts', text: 'demo', charCount: 4, truncated: false }],
  }));
  expect(screen.queryByText('demo.ts')).toBeNull();
});

test('upload menu opens the picker, rejects oversized files and leaves the draft intact', async () => {
  const { input } = renderComposer();
  fireEvent.change(input, { target: { value: 'draft' } });
  fireEvent.click(screen.getByLabelText('Add attachment'));
  const picker = screen.getByLabelText('Upload an image or file');
  const open = vi.spyOn(picker, 'click');
  fireEvent.click(screen.getByRole('button', { name: 'Upload an image or file' }));
  expect(open).toHaveBeenCalledOnce();
  fireEvent.change(picker, { target: { files: [new File([new Uint8Array(10485761)], 'large.txt')] } });
  expect((await screen.findByRole('alert')).textContent).toContain('10 MB');
  expect(screen.getByDisplayValue('draft')).toBeTruthy();
});

test('tool disclosures localize statuses, redact URL arguments and show the result on demand', () => {
  const view = <SummaryBody summaryMarkdown="Answer" toolCalls={[
    { id: '1', name: 'fetch_url', status: 'error', durationMs: 1500, resultSummary: 'Access denied',
      argumentsSummary: JSON.stringify({ url: 'https://user:secret@example.org/news?key=private#token' }) },
    { id: '2', name: 'read_current_page', status: 'success', durationMs: 18, argumentsSummary: '{}', resultSummary: 'Article' },
    { id: '3', name: 'web_search', status: 'running', argumentsSummary: 'climate data' },
  ]} />;
  const { rerender } = render(<Language value="en">{view}</Language>);
  const failed = screen.getByRole('button', { name: /Read linked page.*example.org\/news.*Failed.*1.5 s/, expanded: false });
  expect(failed.outerHTML).not.toMatch(/secret|private|token/);
  expect(screen.queryByText('Access denied')).toBeNull();
  fireEvent.click(failed);
  expect(screen.getByText('Access denied')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Read Current Page.*Done.*18 ms/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Web Search.*climate data.*Running/ })).toBeTruthy();
  rerender(<Language value="zh-CN">{view}</Language>);
  expect(screen.getByRole('button', { name: /读取链接.*失败/, expanded: true })).toBeTruthy();
});

test('source pills support HTTP and HTTPS only, and never expose unsafe snippets', () => {
  render(<Language value="en"><SummaryBody summaryMarkdown="Result" citations={[
    { url: 'http://news.example/a', siteName: 'Journal', title: 'Article', snippet: 'Some context' },
    { url: 'https://docs.example/', title: 'Docs' },
    ...['javascript:alert(1)', 'data:text/html,test', 'file:///tmp/test', '//example.org/', 'https://u:p@host/']
      .map(url => ({ url, title: 'Unsafe', snippet: 'Hidden' })),
  ]} /></Language>);
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.getByRole('link', { name: /Journal.*Article/ }).getAttribute('href')).toBe('http://news.example/a');
  expect(screen.getByRole('link', { name: /docs.example.*Docs/ }).getAttribute('rel')).toBe('noopener noreferrer');
  fireEvent.click(screen.getByRole('button', { name: 'Sources', expanded: false }));
  expect(screen.getByText('Some context')).toBeTruthy();
  expect(screen.queryByText(/Unsafe|Hidden/)).toBeNull();
});

test('file-only messages show PDF and page metadata without exposing the full extracted content', () => {
  render(<Language value="en"><UserBubble content="" attachments={[
    { kind: 'pdf', name: 'report.pdf', charCount: 1500, text: 'private notes', truncated: true },
    { kind: 'page', name: 'Attached article', charCount: 92, text: 'private article' },
  ]} /></Language>);
  expect(screen.getByText('report.pdf')).toBeTruthy();
  expect(screen.getByText(/1500 characters/)).toBeTruthy();
  expect(screen.getByText('Attached article')).toBeTruthy();
  expect(screen.getByText('92 characters')).toBeTruthy();
  expect(screen.queryByText(/private/)).toBeNull();
});

const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];

test('pill select supports keyboard navigation and accepts a selection only on Enter', async () => {
  const change = vi.fn();
  render(<MotionRoot>
    <PillSelect aria-label="Model" defaultValue="a" options={options} onValueChange={change} />
  </MotionRoot>);
  const trigger = screen.getByRole('combobox', { name: 'Model' });
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const first = await screen.findByRole('option', { name: 'Alpha' });
  await waitFor(() => expect(document.activeElement).toBe(first));
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  const second = screen.getByRole('option', { name: 'Beta' });
  await waitFor(() => expect(document.activeElement).toBe(second));
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(second, { key: 'Enter' });
  expect(change).toHaveBeenCalledExactlyOnceWith('b');
  expect(trigger.textContent).toBe('Beta');
  expect(screen.queryByRole('listbox')).toBeNull();
});

test('field select associates an external label with its trigger', async () => {
  render(<>
    <label htmlFor="template">Template</label>
    <SelectField id="template" options={options} placeholder="Choose" />
  </>);
  const trigger = screen.getByRole('combobox', { name: 'Template' });
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
  expect(await screen.findByRole('option', { name: 'Alpha' })).toBeTruthy();
});

test('confirmation focuses cancel, restores focus on Escape and acts only on confirmation', async () => {
  const confirm = vi.fn();
  render(<ConfirmDialog trigger={<button>Delete</button>} title="Delete entry?" description="Cannot be undone."
    cancelLabel="Cancel" confirmLabel="Confirm" onConfirm={confirm} />);
  const trigger = screen.getByRole('button', { name: 'Delete' });
  fireEvent.click(trigger);
  const dialog = screen.getByRole('alertdialog', { name: 'Delete entry?', description: 'Cannot be undone.' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('textarea forwards ref and keyboard events, grows to four lines and shrinks on reset', () => {
  const ref = createRef<HTMLTextAreaElement>();
  const keyDown = vi.fn();
  const input = (value: string) => <AutoGrowTextarea ref={ref} aria-label="Question" value={value}
    onChange={() => {}} onKeyDown={keyDown} style={{ lineHeight: '20px', padding: 0 }} />;
  const { rerender } = render(input(''));
  const field = screen.getByRole('textbox') as HTMLTextAreaElement;
  expect(ref.current).toBe(field);
  expect(field.rows).toBe(1);
  Object.defineProperty(field, 'scrollHeight', { get: () => field.value.split('\n').length * 20 });
  rerender(input('a\nb'));
  expect(field.style.height).toBe('40px');
  rerender(input('a\nb\nc\nd\ne'));
  expect(field.style.height).toBe('80px');
  fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
  expect(keyDown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Enter', shiftKey: true }));
  rerender(input(''));
  expect(field.style.height).toBe('20px');
});
