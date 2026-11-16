import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSyncConfigFormat, useSyncConfigQuery } from '../../src/sync-config/data/sync-config-query';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

const SYNC_RULES = 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n';
const SYNC_STREAMS = 'streams:\n  lists:\n    query: SELECT * FROM lists\n';

describe('sync config terminology', () => {
  it('reads Sync Streams before anything is deployed', async () => {
    const instanceData = createInMemoryInstanceData();
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');

    const { result } = renderHookWithInstanceData(() => useSyncConfigFormat(), { instanceData });

    await waitFor(() => expect(getSyncConfig).toHaveBeenCalled());
    expect(result.current).toBe('sync-streams');
  });

  it('reads Sync Rules from the active sync config', async () => {
    const instanceData = createInMemoryInstanceData({ syncConfig: { active: { content: SYNC_RULES } } });

    const { result } = renderHookWithInstanceData(() => useSyncConfigFormat(), { instanceData });

    await waitFor(() => expect(result.current).toBe('sync-rules'));
  });

  it('follows the deploying sync config while one processes', async () => {
    const instanceData = createInMemoryInstanceData({
      syncConfig: { active: { content: SYNC_RULES }, deploying: { content: SYNC_STREAMS } }
    });
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');

    const { result } = renderHookWithInstanceData(() => useSyncConfigFormat(), { instanceData });

    await waitFor(() => expect(getSyncConfig).toHaveBeenCalled());
    expect(result.current).toBe('sync-streams');
  });

  it('reads Sync Streams, without asking, while the sync config can’t be viewed', () => {
    const instanceData = createInMemoryInstanceData({
      syncConfig: { active: { content: SYNC_RULES } },
      capabilities: { viewSyncConfig: { status: 'unknown' } }
    });
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');

    const { result } = renderHookWithInstanceData(() => useSyncConfigFormat(), { instanceData });

    expect(result.current).toBe('sync-streams');
    expect(getSyncConfig).not.toHaveBeenCalled();
  });

  it('changes when the adapter reports a deployment elsewhere', async () => {
    const instanceData = createInMemoryInstanceData({ syncConfig: { active: { content: SYNC_RULES } } });
    const { result } = renderHookWithInstanceData(() => useSyncConfigFormat(), { instanceData });
    await waitFor(() => expect(result.current).toBe('sync-rules'));

    act(() => {
      instanceData.setSyncConfig({ active: { content: SYNC_STREAMS } });
    });

    await waitFor(() => expect(result.current).toBe('sync-streams'));
  });

  it('subscribes to changes once, however many features read the sync config', async () => {
    const instanceData = createInMemoryInstanceData({ syncConfig: { active: { content: SYNC_RULES } } });
    const subscribe = vi.spyOn(instanceData, 'subscribeToSyncConfig');

    const { result } = renderHookWithInstanceData(
      () => [useSyncConfigFormat(), useSyncConfigFormat(), useSyncConfigQuery().data] as const,
      { instanceData }
    );

    await waitFor(() => expect(result.current[0]).toBe('sync-rules'));
    expect(subscribe).toHaveBeenCalledOnce();
  });
});
