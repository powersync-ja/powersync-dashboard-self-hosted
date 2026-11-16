/**
 * @fileoverview Keeps the deployed sync config entry current for every feature that reads it
 * @module sync-config/data/useWatchSyncConfig
 */

import type { InstanceData } from '../../instance-data/InstanceData';
import { instanceDataKeys } from '../../instance-data/keys';
import { useInvalidateOnChange } from '../../instance-data/useInvalidateOnChange';
import { useInvalidateOnDeploymentChange } from './useInvalidateOnDeploymentChange';

/**
 * Reads the deployed sync config again whenever the adapter reports a change or the instance's
 * diagnostics show a different deployment. `InstanceDataProvider` runs it once, so every reader
 * shares one subscription, however many features read the entry.
 */
export function useWatchSyncConfig(instanceData: InstanceData) {
  const isEnabled = instanceData.capabilities.viewSyncConfig.status === 'available';
  useInvalidateOnChange({
    subscribe: instanceData.subscribeToSyncConfig,
    instanceId: instanceData.instanceId,
    queryKeyFor: instanceDataKeys.syncConfig,
    enabled: isEnabled
  });
  useInvalidateOnDeploymentChange({ instanceId: instanceData.instanceId, enabled: isEnabled });
}
