import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDiagnosticsQuery, useDiagnosticsView } from '../../src/diagnostics/diagnostics-query';
import { InstanceUnreachableError } from '../../src/instance-data/InstanceData';
import { instanceDataKeys } from '../../src/instance-data/keys';
import {
  buildDiagnosticsError,
  buildServiceDiagnostics,
  buildSyncConfigDiagnostics,
  createInMemoryInstanceData,
  FIXTURE_SLOT_NAME
} from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

describe('diagnostics query', () => {
  it('caches the snapshot under the instance it belongs to', async () => {
    const diagnostics = buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() });
    const instanceData = createInMemoryInstanceData({ instanceId: 'instance_a', diagnostics });

    const { result, queryClient } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(instanceDataKeys.diagnostics('instance_a'))).toEqual(diagnostics);
  });

  it('resolves the version from version_label when the payload reports one', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '12' }) })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.data?.active).toBeDefined());
    expect(result.current.data?.active?.version).toBe('12');
    // The hash always comes from the slot name, never from the label.
    expect(result.current.data?.active?.versionHash).toBe('ca77');
  });

  it('reads each version’s replication phase and when it last replicated a change', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ lastCheckpointTs: '2026-06-15T12:00:00.000Z' }),
        deploying: buildSyncConfigDiagnostics({ isInitialReplicationDone: false })
      })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.data?.active).toBeDefined());
    expect(result.current.data?.active).toMatchObject({
      isInitialReplicationDone: true,
      lastChangeReplicatedAt: '2026-06-15T12:00:00.000Z'
    });
    expect(result.current.data?.deploying?.isInitialReplicationDone).toBe(false);
    expect(result.current.data?.deploying?.lastChangeReplicatedAt).toBeUndefined();
  });

  it('reads the unreplicated log bytes of each connection from the active version only', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ replicationLagBytes: 1_234 }),
        deploying: buildSyncConfigDiagnostics({ replicationLagBytes: 9_999 })
      })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.data?.active).toBeDefined());
    expect(result.current.data?.databaseConnections[0]?.unreplicatedLogBytes).toBe(1_234);
  });

  it('reads no unreplicated log bytes when the Service doesn’t report them or nothing is active', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ deploying: buildSyncConfigDiagnostics({ replicationLagBytes: 9_999 }) })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.data?.deploying).toBeDefined());
    expect(result.current.data?.databaseConnections[0]?.unreplicatedLogBytes).toBeUndefined();
  });

  it('falls back to the replication slot version when no label is reported', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.data?.active).toBeDefined());
    expect(result.current.data?.active).toMatchObject({
      name: FIXTURE_SLOT_NAME,
      version: '7',
      versionHash: 'ca77',
      timestamp: '2026-01-01T00:00:00.000Z'
    });
  });

  it('summarises errors per sync config version and across connections', async () => {
    const warning = buildDiagnosticsError({ level: 'warning' });
    const fatal = buildDiagnosticsError({ level: 'fatal', message: 'Slot dropped' });
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ errors: [warning] }),
        deploying: buildSyncConfigDiagnostics({ errors: [warning, fatal] }),
        connectionErrors: [fatal]
      })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.active).toMatchObject({ hasErrors: true, allWarnings: true });
    expect(result.current.data?.deploying).toMatchObject({ hasErrors: true, allWarnings: false });
    expect(result.current.data?.connection).toEqual({ errors: [fatal], hasErrors: true });
  });

  it.each([
    { status: 'unknown' as const },
    { status: 'unavailable' as const, reason: 'Data will appear here once you configure a database connection' }
  ])('does not request diagnostics while the capability is $status', async (diagnosticsCapability) => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: diagnosticsCapability },
      diagnostics: buildServiceDiagnostics()
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.isPending).toBe(true);
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('does not request diagnostics when the caller disables the query', () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics() });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery({ enabled: false }), { instanceData });

    expect(result.current.fetchStatus).toBe('idle');
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('requests diagnostics once the capability becomes available', async () => {
    const pending = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() })
    });

    const { result, setInstanceData } = renderHookWithInstanceData(() => useDiagnosticsQuery(), {
      instanceData: pending
    });
    setInstanceData({ ...pending, capabilities: { ...pending.capabilities, diagnostics: { status: 'available' } } });

    await waitFor(() => expect(result.current.data?.active?.version).toBe('7'));
  });

  it('surfaces the adapter error', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new Error('Service unavailable'));

    const { result } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Service unavailable');
  });

  it.each([
    {
      state: 'healthy',
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() }),
      interval: 60_000
    },
    {
      state: 'deploying',
      diagnostics: buildServiceDiagnostics({ deploying: buildSyncConfigDiagnostics() }),
      interval: 5_000
    },
    {
      state: 'deploying with issues',
      diagnostics: buildServiceDiagnostics({
        deploying: buildSyncConfigDiagnostics({ errors: [buildDiagnosticsError()] }),
        connectionErrors: [buildDiagnosticsError()]
      }),
      interval: 5_000
    },
    ...(['warning', 'fatal'] as const).flatMap((level) => [
      {
        state: `active sync config ${level}`,
        diagnostics: buildServiceDiagnostics({
          active: buildSyncConfigDiagnostics({ errors: [buildDiagnosticsError({ level })] })
        }),
        interval: 15_000
      },
      {
        state: `connection ${level}`,
        diagnostics: buildServiceDiagnostics({ connectionErrors: [buildDiagnosticsError({ level })] }),
        interval: 15_000
      }
    ])
  ])('polls every $interval ms when $state, then slows down after recovery', async ({ diagnostics, interval }) => {
    vi.useFakeTimers();
    const instanceData = createInMemoryInstanceData({ diagnostics });
    const { result, unmount, queryClient } = renderHookWithInstanceData(() => useDiagnosticsQuery(), { instanceData });

    const advanceTime = async (milliseconds: number) => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(milliseconds);
      });
    };

    try {
      await advanceTime(1);
      expect(result.current.isSuccess).toBe(true);
      expect(instanceData.diagnosticsRequestCount).toBe(1);

      instanceData.setDiagnostics(buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() }));
      await advanceTime(interval - 2);
      expect(instanceData.diagnosticsRequestCount).toBe(1);
      await advanceTime(1);
      expect(instanceData.diagnosticsRequestCount).toBe(2);

      await advanceTime(59_999);
      expect(instanceData.diagnosticsRequestCount).toBe(2);
      await advanceTime(1);
      expect(instanceData.diagnosticsRequestCount).toBe(3);
    } finally {
      unmount();
      queryClient.clear();
      vi.useRealTimers();
    }
  });
});

describe('diagnostics view', () => {
  it('is unavailable, with the capability’s reason, without requesting', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unavailable', reason: 'Diagnostics are off for this instance.' } },
      diagnostics: buildServiceDiagnostics()
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsView(), { instanceData });

    expect(result.current).toEqual({ status: 'unavailable', reason: 'Diagnostics are off for this instance.' });
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('is loading while the capability is unknown, even when a snapshot is cached', async () => {
    const available = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics() });
    const { result, setInstanceData } = renderHookWithInstanceData(() => useDiagnosticsView(), {
      instanceData: available
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    setInstanceData({ ...available, capabilities: { ...available.capabilities, diagnostics: { status: 'unknown' } } });

    expect(result.current).toEqual({ status: 'loading' });
  });

  it('is ready with the summarised snapshot', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '3' }) })
    });

    const { result } = renderHookWithInstanceData(() => useDiagnosticsView(), { instanceData });

    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.status === 'ready' && result.current.summary.active?.version).toBe('3');
  });

  it('tells an unreachable instance apart from another failure', async () => {
    const unreachable = createInMemoryInstanceData();
    unreachable.failNextDiagnostics(new InstanceUnreachableError('The instance could not be reached.'));
    const failed = createInMemoryInstanceData();
    failed.failNextDiagnostics(new Error('Service unavailable'));

    const { result: unreachableView } = renderHookWithInstanceData(() => useDiagnosticsView(), {
      instanceData: unreachable
    });
    const { result: failedView } = renderHookWithInstanceData(() => useDiagnosticsView(), { instanceData: failed });

    await waitFor(() => expect(unreachableView.current.status).toBe('unreachable'));
    expect(unreachableView.current.status === 'unreachable' && unreachableView.current.error.message).toBe(
      'The instance could not be reached.'
    );
    await waitFor(() => expect(failedView.current.status).toBe('error'));
    expect(failedView.current.status === 'error' && failedView.current.error.message).toBe('Service unavailable');
  });

  it('stays ready with the last snapshot when a refetch fails', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() })
    });
    const { result, queryClient } = renderHookWithInstanceData(() => useDiagnosticsView(), { instanceData });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    instanceData.failNextDiagnostics(new InstanceUnreachableError('The instance could not be reached.'));
    await act(() => queryClient.refetchQueries({ queryKey: instanceDataKeys.diagnostics('instance_1') }));

    expect(instanceData.diagnosticsRequestCount).toBe(2);
    expect(result.current.status).toBe('ready');
  });
});
