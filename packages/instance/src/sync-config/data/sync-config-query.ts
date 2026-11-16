/**
 * @fileoverview The instance's deployed sync config, shared by every feature that reads it
 * @module sync-config/data/sync-config-query
 *
 * `InstanceDataProvider` reads it again when the adapter reports a change or diagnostics show a
 * different deployment, once for every reader (`useWatchSyncConfig`).
 */

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { InstanceData, SyncConfigFormat } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import { resolveSyncConfigFormat } from './sync-config-format';

export const syncConfigQueryOptions = (instanceData: Pick<InstanceData, 'instanceId' | 'getSyncConfig'>) =>
  queryOptions({
    queryKey: instanceDataKeys.syncConfig(instanceData.instanceId),
    queryFn: ({ signal }) => instanceData.getSyncConfig({ signal })
  });

const isSyncConfigViewable = (instanceData: InstanceData) =>
  instanceData.capabilities.viewSyncConfig.status === 'available';

/** Reads the active and deploying sync config. */
export const useSyncConfigQuery = () => {
  const instanceData = useInstanceData();
  return useQuery({
    ...syncConfigQueryOptions(instanceData),
    enabled: isSyncConfigViewable(instanceData)
  });
};

/**
 * The terminology the instance's sync config uses, from the deployed config. Sync Streams until it
 * is read, and when it can't be.
 */
export const useSyncConfigFormat = (): SyncConfigFormat => {
  const instanceData = useInstanceData();
  const { data } = useQuery({
    ...syncConfigQueryOptions(instanceData),
    enabled: isSyncConfigViewable(instanceData),
    select: resolveSyncConfigFormat
  });
  return data ?? 'sync-streams';
};
