/**
 * @fileoverview Reprocessing the instance shown
 * @module reprocess/useReprocess
 */

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { Capability, InstanceData } from '../instance-data/InstanceData';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { errorMessageOr } from '../instance-data/error-message';
import { instanceDataKeys } from '../instance-data/keys';
import { useInstanceAction } from '../instance-data/useInstanceAction';

export const REPROCESS_UNAVAILABLE_REASON = 'Reprocess is unavailable for this instance.';

/** `unknown` without a reason is still loading, so there is nothing to explain yet. */
const describeUnavailable = (capability: Capability) => {
  if (capability.status === 'available') {
    return undefined;
  }
  return capability.reason ?? (capability.status === 'unavailable' ? REPROCESS_UNAVAILABLE_REASON : undefined);
};

export interface ReprocessState {
  /** Whether the instance shown can be reprocessed now. `unknown` never implies it can. */
  canReprocess: boolean;
  /** Why it can't, for the disabled action's tooltip; absent while the capability is still loading */
  unavailableReason?: string;
  /** Whether a reprocess started for the instance shown is still waiting to be accepted */
  isReprocessing: boolean;
  /** Reprocesses the instance shown. Does nothing without the capability or while one is pending. */
  reprocess: () => Promise<void>;
}

/**
 * Reprocesses through the adapter, then reads the instance's diagnostics and deployed sync config
 * again. Success and failure are reported once, and only while the instance they belong to is
 * still shown.
 */
export function useReprocess(): ReprocessState {
  const instanceData = useInstanceData();
  const queryClient = useQueryClient();
  const { instanceId, capabilities } = instanceData;
  const capability = capabilities.reprocess;
  const canReprocess = capability.status === 'available';

  const shownInstanceIdRef = useRef(instanceId);
  useEffect(() => {
    shownInstanceIdRef.current = instanceId;
  }, [instanceId]);

  /** Resolves to whether the instance accepted the request; says why once if it didn't. */
  const reprocessing = useInstanceAction('reprocess', async (target: InstanceData) => {
    try {
      await target.reprocess();
      return true;
    } catch (error) {
      if (shownInstanceIdRef.current === target.instanceId) {
        toast.error('Reprocess failed', {
          description: errorMessageOr(error, 'The instance didn’t accept the request.')
        });
      }
      return false;
    }
  });

  const run = async (target: InstanceData) => {
    // The button checks too; this keeps the capability with the request.
    if (target.capabilities.reprocess.status !== 'available' || reprocessing.isRunningNow()) {
      return;
    }
    if (!(await reprocessing.run(target))) {
      return;
    }
    target.track?.({ name: 'reprocess' });
    // Accepted is accepted: failing to read the new state again doesn't undo the request.
    await Promise.allSettled([
      queryClient.invalidateQueries({ queryKey: instanceDataKeys.diagnostics(target.instanceId) }),
      queryClient.invalidateQueries({ queryKey: instanceDataKeys.syncConfig(target.instanceId) })
    ]);
    if (shownInstanceIdRef.current === target.instanceId) {
      toast.success('Reprocess started', { description: 'Clients re-sync once the sync buckets are rebuilt.' });
    }
  };

  return {
    canReprocess,
    unavailableReason: describeUnavailable(capability),
    isReprocessing: reprocessing.isRunning,
    reprocess: () => run(instanceData)
  };
}
