import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { AutoGrowTextarea, ConfirmDialog, MotionRoot, PillSelect, SelectField } from '../src/components/ui';

afterEach(cleanup);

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
