import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiagnosticsSessionLifecycle } from '../../src/sync-test/DiagnosticsSession';

const mocks = vi.hoisted(() => ({
  sessions: [] as Array<{ lifecycle: DiagnosticsSessionLifecycle }>,
  steps: [] as string[],
  openGate: null as Promise<void> | null,
  downloadError: undefined as Error | undefined
}));

vi.mock('../../src/sync-test/DiagnosticsSession', () => ({
  DiagnosticsSession: class {
    constructor(
      _options: unknown,
      public lifecycle: DiagnosticsSessionLifecycle
    ) {
      mocks.sessions.push(this);
    }
    open = async () => {
      await mocks.openGate;
      mocks.steps.push(`open ${mocks.sessions.indexOf(this)}${this.lifecycle.isFresh ? ' fresh' : ''}`);
      return mocks.downloadError;
    };
    close = async () => {
      mocks.steps.push(`close ${mocks.sessions.indexOf(this)}`);
    };
  }
}));

import { useDiagnosticsSession } from '../../src/sync-test/useDiagnosticsSession';

const options = { credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' };

/** Holds every session's open until the returned function is called. */
function holdOpens(): () => void {
  let finishOpen = () => {};
  mocks.openGate = new Promise<void>((resolve) => {
    finishOpen = resolve;
  });
  return finishOpen;
}

describe('useDiagnosticsSession', () => {
  beforeEach(() => {
    mocks.sessions.length = 0;
    mocks.steps.length = 0;
    mocks.openGate = null;
    mocks.downloadError = undefined;
  });

  it('answers Clear & re-sync by closing the session, then opening a new one on an empty database', async () => {
    const { result } = renderHook(() => useDiagnosticsSession());
    await act(() => result.current.connect({ credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' }));
    await act(() => mocks.sessions[0]!.lifecycle.onClearData());

    expect(mocks.steps.slice(0, 3)).toEqual(['open 0', 'close 0', 'open 1 fresh']);
    expect(result.current.session).toBe(mocks.sessions[1]);
  });

  it('closes a session that is still connecting when the page is left', async () => {
    let finishOpen = () => {};
    mocks.openGate = new Promise<void>((resolve) => {
      finishOpen = resolve;
    });
    const sessionCount = mocks.sessions.length;
    const { result, unmount } = renderHook(() => useDiagnosticsSession());
    let connecting: Promise<unknown> = Promise.resolve();
    await act(async () => {
      connecting = result.current.connect({ credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' });
      await vi.waitFor(() => expect(mocks.sessions).toHaveLength(sessionCount + 1));
    });

    unmount();

    expect(mocks.steps).toContain(`close ${sessionCount}`);
    expect(mocks.steps).not.toContain(`open ${sessionCount}`);
    finishOpen();
    await act(() => connecting);
  });

  it('reports a connect the service rejected as failed, and keeps its session open to show why', async () => {
    mocks.downloadError = new Error('[PSYNC_S2101] Could not find an appropriate key in the keystore');
    const { result } = renderHook(() => useDiagnosticsSession());

    const outcome = await act(() =>
      result.current.connect({ credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' })
    );

    expect(outcome).toEqual({ status: 'failed', error: mocks.downloadError.message });
    expect(result.current.session).toBe(mocks.sessions.at(-1));
  });

  it('reports a connect the page was left during as abandoned, not connected', async () => {
    let finishOpen = () => {};
    mocks.openGate = new Promise<void>((resolve) => {
      finishOpen = resolve;
    });
    const sessionCount = mocks.sessions.length;
    const { result, unmount } = renderHook(() => useDiagnosticsSession());
    let connecting: Promise<unknown> = Promise.resolve();
    await act(async () => {
      connecting = result.current.connect({ credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' });
      await vi.waitFor(() => expect(mocks.sessions).toHaveLength(sessionCount + 1));
    });

    unmount();
    finishOpen();

    await expect(connecting).resolves.toEqual({ status: 'abandoned' });
  });

  it('stays disconnected when Disconnect is clicked while Clear & re-sync opens the replacement', async () => {
    const { result } = renderHook(() => useDiagnosticsSession());
    await act(() => result.current.connect(options));
    const finishOpen = holdOpens();
    let clearing: Promise<void> = Promise.resolve();
    await act(async () => {
      clearing = mocks.sessions[0]!.lifecycle.onClearData();
      await vi.waitFor(() => expect(mocks.sessions).toHaveLength(2));
    });

    act(() => result.current.disconnect());
    finishOpen();
    await act(() => clearing);

    expect(mocks.steps).toContain('close 1');
    expect(result.current.session).toBeNull();
  });

  it('opens no session when a connect resumes after the page is left', async () => {
    const sessionCount = mocks.sessions.length;
    const { result, unmount } = renderHook(() => useDiagnosticsSession());
    const { connect } = result.current;
    unmount();

    const outcome = await act(() => connect({ credentials: { endpoint: 'https://a.test', token: 't' }, subject: 'u' }));

    expect(outcome).toEqual({ status: 'abandoned' });
    expect(mocks.sessions).toHaveLength(sessionCount);
  });
});
