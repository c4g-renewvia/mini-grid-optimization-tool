import '@/test/setupDom';

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { DialogsProvider, useDialogs } from './dialogs-provider';

afterEach(cleanup);

function setup() {
  const captured: Array<ReturnType<typeof useDialogs>> = [];
  function Grab() {
    captured.push(useDialogs());
    return null;
  }
  render(
    <DialogsProvider>
      <Grab />
    </DialogsProvider>
  );
  return () => captured[captured.length - 1];
}

describe('DialogsProvider', () => {
  it('confirm resolves true when confirmed', async () => {
    const get = setup();
    let result: Promise<boolean> | undefined;
    act(() => {
      result = get().confirm({ title: 'Delete it?', confirmText: 'Delete' });
    });
    await screen.findByText('Delete it?');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    assert.equal(await result, true);
  });

  it('confirm resolves false when cancelled', async () => {
    const get = setup();
    let result: Promise<boolean> | undefined;
    act(() => {
      result = get().confirm({ title: 'Sure?' });
    });
    await screen.findByText('Sure?');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    assert.equal(await result, false);
  });

  it('prompt resolves the entered text, or null when cancelled', async () => {
    const get = setup();
    let entered: Promise<string | null> | undefined;
    act(() => {
      entered = get().prompt({ title: 'Name?', confirmText: 'Save' });
    });
    const input = await screen.findByRole('textbox');
    fireEvent.change(input, { target: { value: 'My grid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    assert.equal(await entered, 'My grid');

    let cancelled: Promise<string | null> | undefined;
    act(() => {
      cancelled = get().prompt({ title: 'Again?' });
    });
    await screen.findByText('Again?');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    assert.equal(await cancelled, null);
  });

  it('keeps confirm/prompt identities stable across renders', () => {
    const get = setup();
    const first = get();
    act(() => {
      void get().confirm({ title: 'x' });
    });
    assert.equal(get().confirm, first.confirm);
    assert.equal(get().prompt, first.prompt);
  });
});
