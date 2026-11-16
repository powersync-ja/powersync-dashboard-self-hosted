/**
 * @fileoverview The instance's Sync Config Draft as persisted by the app
 * @module sync-config/data/sync-config-draft-query
 */

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { InstanceData } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import { useInvalidateOnChange } from '../../instance-data/useInvalidateOnChange';

export const syncConfigDraftQueryOptions = (instanceData: Pick<InstanceData, 'instanceId' | 'syncConfigDrafts'>) =>
  queryOptions({
    queryKey: instanceDataKeys.syncConfigDraft(instanceData.instanceId),
    queryFn: () => instanceData.syncConfigDrafts.get(),
    // Only changes through the editor's own writes, which read it again, or the store's
    // notifications.
    staleTime: Infinity
  });

/** Reads the persisted draft, again whenever the store reports a change from elsewhere. */
export const useSyncConfigDraftQuery = () => {
  const instanceData = useInstanceData();

  useInvalidateOnChange({
    subscribe: instanceData.syncConfigDrafts.subscribe,
    instanceId: instanceData.instanceId,
    queryKeyFor: instanceDataKeys.syncConfigDraft
  });

  return useQuery(syncConfigDraftQueryOptions(instanceData));
};
