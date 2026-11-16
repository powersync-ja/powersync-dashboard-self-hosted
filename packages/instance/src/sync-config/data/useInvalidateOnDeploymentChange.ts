/**
 * @fileoverview Reads the deployed sync config again when diagnostics show a deployment change
 * @module sync-config/data/useInvalidateOnDeploymentChange
 *
 * Every instance reports its active and deploying sync config on diagnostics, in the same shape in
 * Cloud and self-hosted. When either changes (a deployment starting or finishing, or a reprocess),
 * the deployed sync config is read again, whichever adapter the instance has.
 */

import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { ServiceDiagnostics } from '../../instance-data/InstanceData';
import { instanceDataKeys } from '../../instance-data/keys';

/** Changes whenever a sync config starts or finishes deploying, or a reprocess starts. */
export const deploymentFingerprint = ({ active_sync_rules, deploying_sync_rules }: ServiceDiagnostics) =>
  [active_sync_rules, deploying_sync_rules]
    .map((syncConfig) =>
      syncConfig ? `${syncConfig.connections[0]?.slot_name ?? ''}:${syncConfig.version_label ?? ''}` : '-'
    )
    .join('|');

export interface UseInvalidateOnDeploymentChangeOptions {
  instanceId: string;
  enabled?: boolean;
}

/**
 * Watches the instance's diagnostics entry without reading it, so it adds no request or poll: it
 * reacts to whichever feature or app keeps diagnostics fresh.
 */
export function useInvalidateOnDeploymentChange({
  instanceId,
  enabled = true
}: UseInvalidateOnDeploymentChangeOptions) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const diagnosticsKey = instanceDataKeys.diagnostics(instanceId);
    const diagnosticsHash = hashKey(diagnosticsKey);
    const readFingerprint = () => {
      const diagnostics = queryClient.getQueryData<ServiceDiagnostics>(diagnosticsKey);
      return diagnostics && deploymentFingerprint(diagnostics);
    };

    let previous = readFingerprint();
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryHash !== diagnosticsHash) {
        return;
      }
      const next = readFingerprint();
      if (next === undefined || next === previous) {
        return;
      }
      // The first snapshot is the baseline: the deployed sync config is read on its own anyway.
      const hasChanged = previous !== undefined;
      previous = next;
      if (hasChanged) {
        void queryClient.invalidateQueries({ queryKey: instanceDataKeys.syncConfig(instanceId), exact: true });
      }
    });
  }, [enabled, instanceId, queryClient]);
}
