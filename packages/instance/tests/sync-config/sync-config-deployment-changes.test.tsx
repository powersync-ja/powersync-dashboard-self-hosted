import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDiagnosticsQuery } from '../../src/diagnostics/diagnostics-query';
import { instanceDataKeys } from '../../src/instance-data/keys';
import { useSyncConfigQuery } from '../../src/sync-config/data/sync-config-query';
import { buildServiceDiagnostics, buildSyncConfigDiagnostics, createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

const ACTIVE = buildSyncConfigDiagnostics({ slotName: 'powersync_1_7_ca77', versionLabel: '7' });
const DEPLOYING = buildSyncConfigDiagnostics({ slotName: 'powersync_1_8_ab12', versionLabel: '8' });

const renderSyncConfigWithDiagnostics = (instanceData: ReturnType<typeof createInMemoryInstanceData>) =>
  renderHookWithInstanceData(() => ({ syncConfig: useSyncConfigQuery(), diagnostics: useDiagnosticsQuery() }), {
    instanceData
  });

describe('deployed sync config across deployments', () => {
  it('reads the deployed sync config again when diagnostics show a deployment starting', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics({ active: ACTIVE }) });
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');
    const { result, queryClient } = renderSyncConfigWithDiagnostics(instanceData);
    await waitFor(() => expect(result.current.diagnostics.isSuccess && result.current.syncConfig.isSuccess).toBe(true));
    expect(getSyncConfig).toHaveBeenCalledOnce();

    instanceData.setDiagnostics(buildServiceDiagnostics({ active: ACTIVE, deploying: DEPLOYING }));
    await act(() => queryClient.refetchQueries({ queryKey: instanceDataKeys.diagnostics('instance_1') }));

    await waitFor(() => expect(getSyncConfig).toHaveBeenCalledTimes(2));
  });

  it('reads it again when the deployment finishes', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: ACTIVE, deploying: DEPLOYING })
    });
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');
    const { result, queryClient } = renderSyncConfigWithDiagnostics(instanceData);
    await waitFor(() => expect(result.current.diagnostics.isSuccess && result.current.syncConfig.isSuccess).toBe(true));

    instanceData.setDiagnostics(buildServiceDiagnostics({ active: DEPLOYING }));
    await act(() => queryClient.refetchQueries({ queryKey: instanceDataKeys.diagnostics('instance_1') }));

    await waitFor(() => expect(getSyncConfig).toHaveBeenCalledTimes(2));
  });

  it('doesn’t read it again while diagnostics show the same deployment', async () => {
    const diagnostics = buildServiceDiagnostics({ active: ACTIVE });
    const instanceData = createInMemoryInstanceData({ diagnostics });
    const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');
    const { result, queryClient } = renderSyncConfigWithDiagnostics(instanceData);
    await waitFor(() => expect(result.current.diagnostics.isSuccess && result.current.syncConfig.isSuccess).toBe(true));

    await act(() => queryClient.refetchQueries({ queryKey: instanceDataKeys.diagnostics('instance_1') }));

    expect(instanceData.diagnosticsRequestCount).toBe(2);
    expect(getSyncConfig).toHaveBeenCalledOnce();
  });

  it('requests no diagnostics of its own', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics({ active: ACTIVE }) });

    const { result } = renderHookWithInstanceData(() => useSyncConfigQuery(), { instanceData });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });
});
