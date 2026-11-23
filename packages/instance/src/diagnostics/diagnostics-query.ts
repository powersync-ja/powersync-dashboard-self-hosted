/**
 * @fileoverview The instance's diagnostics snapshot, shared by every feature that reads it
 * @module diagnostics/diagnostics-query
 */

import { queryOptions, useQuery } from '@tanstack/react-query';
import { type InstanceData, InstanceUnreachableError, type ServiceDiagnostics } from '../instance-data/InstanceData';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../instance-data/keys';
import { describeDatabaseConnection } from './database-connection';
import type { DiagnosticsSummary, SyncConfigDiagnostics, SyncConfigStatusInfo } from './diagnostics.types';
import { resolveSyncConfigVersion } from './sync-config-version';

const DEPLOYING_POLL_INTERVAL_MS = 5_000;
const ISSUES_POLL_INTERVAL_MS = 15_000;
const UNREACHABLE_POLL_INTERVAL_MS = 15_000;
const POLL_INTERVAL_MS = 60_000;

const toStatusInfo = (diagnostics: SyncConfigDiagnostics | undefined): SyncConfigStatusInfo | undefined => {
  if (!diagnostics) {
    return undefined;
  }
  const connection = diagnostics.connections[0];
  const errors = diagnostics.errors ?? [];

  return {
    name: connection?.slot_name,
    ...resolveSyncConfigVersion(diagnostics.version_label, connection?.slot_name),
    timestamp: connection?.last_keepalive_ts,
    isInitialReplicationDone: connection?.initial_replication_done ?? false,
    lastChangeReplicatedAt: connection?.last_checkpoint_ts,
    errors,
    hasErrors: errors.length > 0,
    allWarnings: errors.every((error) => error.level === 'warning')
  };
};

export const summariseDiagnostics = (diagnostics: ServiceDiagnostics): DiagnosticsSummary => {
  const connectionErrors = diagnostics.connections.flatMap((connection) => connection.errors);
  // The active sync config's replication stream reports, per source connection, how much of its log
  // is still unreplicated; the deploying one's stream is a separate copy and isn't shown.
  const activeStreams = diagnostics.active_sync_rules?.connections ?? [];
  const unreplicatedLogBytes = (connectionId: string) =>
    activeStreams.find((stream) => stream.id === connectionId)?.replication_lag_bytes;

  return {
    active: toStatusInfo(diagnostics.active_sync_rules),
    deploying: toStatusInfo(diagnostics.deploying_sync_rules),
    connection: {
      errors: connectionErrors,
      hasErrors: connectionErrors.length > 0
    },
    databaseConnections: diagnostics.connections.map((connection) => ({
      ...describeDatabaseConnection(connection),
      unreplicatedLogBytes: unreplicatedLogBytes(connection.id)
    }))
  };
};

/**
 * The raw snapshot, for an app that reads fields shared features don't, such as its own
 * compatibility checks. It shares the cache entry and polling of `diagnosticsQueryOptions`, so the
 * instance is still requested once.
 *
 * Polls fastest during deployment and more frequently while issues remain or the instance is
 * unreachable, then slows down after recovery.
 */
export const diagnosticsSnapshotQueryOptions = (instanceData: Pick<InstanceData, 'instanceId' | 'getDiagnostics'>) =>
  queryOptions({
    queryKey: instanceDataKeys.diagnostics(instanceData.instanceId),
    queryFn: ({ signal }) => instanceData.getDiagnostics({ signal }),
    refetchInterval: (query) => {
      if (query.state.error instanceof InstanceUnreachableError) {
        return UNREACHABLE_POLL_INTERVAL_MS;
      }
      const diagnostics = query.state.data;
      if (diagnostics?.deploying_sync_rules) {
        return DEPLOYING_POLL_INTERVAL_MS;
      }

      const hasIssues =
        !!diagnostics?.active_sync_rules?.errors?.length ||
        !!diagnostics?.connections.some((connection) => connection.errors.length > 0);
      return hasIssues ? ISSUES_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
    }
  });

/** The snapshot summarised for shared features. */
export const diagnosticsQueryOptions = (instanceData: Pick<InstanceData, 'instanceId' | 'getDiagnostics'>) =>
  queryOptions({
    ...diagnosticsSnapshotQueryOptions(instanceData),
    select: summariseDiagnostics
  });

export interface UseDiagnosticsQueryOptions {
  /** Narrows the gate further. The query never runs unless the diagnostics capability is available. */
  enabled?: boolean;
}

export const useDiagnosticsQuery = ({ enabled = true }: UseDiagnosticsQueryOptions = {}) => {
  const instanceData = useInstanceData();
  return useQuery({
    ...diagnosticsQueryOptions(instanceData),
    enabled: enabled && instanceData.capabilities.diagnostics.status === 'available'
  });
};

/**
 * What a diagnostics tile has to show. Each tile renders `unavailable` and `unreachable` its own
 * way: Issues explains an unreachable instance, the others stay empty meanwhile.
 */
export type DiagnosticsView =
  | { status: 'unavailable'; reason?: string }
  | { status: 'loading' }
  | { status: 'unreachable'; error: InstanceUnreachableError }
  | { status: 'error'; error: Error }
  | { status: 'ready'; summary: DiagnosticsSummary };

/** The diagnostics snapshot resolved into the one state a tile renders. */
export function useDiagnosticsView(): DiagnosticsView {
  const { capabilities } = useInstanceData();
  const { data, error, isPending } = useDiagnosticsQuery();
  const capability = capabilities.diagnostics;

  if (capability.status === 'unavailable') {
    return { status: 'unavailable', reason: capability.reason };
  }
  // `unknown` is loading even when an earlier snapshot is cached: it never implies support.
  if (capability.status === 'unknown' || isPending) {
    return { status: 'loading' };
  }
  // A failed refetch keeps the last snapshot on screen; only fall back when there is none.
  if (data) {
    return { status: 'ready', summary: data };
  }
  if (error instanceof InstanceUnreachableError) {
    return { status: 'unreachable', error };
  }
  return error ? { status: 'error', error } : { status: 'loading' };
}
