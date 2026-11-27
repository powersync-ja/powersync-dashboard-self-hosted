/**
 * @fileoverview Builders for Service diagnostics payloads in tests and fixtures
 * @module testing/diagnostics-fixtures
 */

import type { DiagnosticsError, SyncConfigDiagnostics } from '../diagnostics/diagnostics.types';
import type { ServiceDiagnostics } from '../instance-data/InstanceData';

export const FIXTURE_SLOT_NAME = 'powersync_68c7e2638086a292515d0c15_7_ca77';

export const buildDiagnosticsError = (overrides: Partial<DiagnosticsError> = {}): DiagnosticsError => ({
  level: 'warning',
  message: 'Replication is slow',
  ts: '2026-01-01T00:00:00.000Z',
  ...overrides
});

export const buildSyncConfigDiagnostics = ({
  slotName = FIXTURE_SLOT_NAME,
  versionLabel,
  errors = [],
  replicationLagBytes,
  isInitialReplicationDone = true,
  lastCheckpointTs
}: {
  slotName?: string;
  versionLabel?: string;
  errors?: DiagnosticsError[];
  replicationLagBytes?: number;
  /** False while the initial replication runs */
  isInitialReplicationDone?: boolean;
  /** When the last checkpoint carrying changes was written */
  lastCheckpointTs?: string;
} = {}): SyncConfigDiagnostics => ({
  version_label: versionLabel,
  errors,
  connections: [
    {
      // Matches the source connection `buildServiceDiagnostics` reports.
      id: 'connection_1',
      tag: 'default',
      slot_name: slotName,
      initial_replication_done: isInitialReplicationDone,
      tables: [],
      last_keepalive_ts: '2026-01-01T00:00:00.000Z',
      last_checkpoint_ts: lastCheckpointTs,
      replication_lag_bytes: replicationLagBytes
    }
  ]
});

export const buildServiceDiagnostics = ({
  active,
  deploying,
  connectionErrors = []
}: {
  active?: SyncConfigDiagnostics;
  deploying?: SyncConfigDiagnostics;
  connectionErrors?: DiagnosticsError[];
} = {}): ServiceDiagnostics => ({
  connections: [
    {
      id: 'connection_1',
      postgres_uri: 'postgresql://db.example.com:5432/app',
      connected: connectionErrors.length === 0,
      errors: connectionErrors
    }
  ],
  active_sync_rules: active,
  deploying_sync_rules: deploying
});
