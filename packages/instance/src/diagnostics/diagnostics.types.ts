import type { DatabaseConnectionInfo } from './database-connection';
import type { ServiceDiagnostics } from '../instance-data/InstanceData';

export type SyncConfigDiagnostics = NonNullable<ServiceDiagnostics['active_sync_rules']>;
export type DiagnosticsError = SyncConfigDiagnostics['errors'][number];

/** One sync config version (active or deploying) as the Health features show it. */
export type SyncConfigStatusInfo = {
  /** The replication slot name */
  name?: string;
  timestamp?: string;
  /** False while the initial replication of the source database runs, true once changes stream. */
  isInitialReplicationDone: boolean;
  /**
   * When the latest change from the source database was replicated: the last checkpoint that
   * carried changes. Every source database reports it the same way, so an idle source reads old.
   */
  lastChangeReplicatedAt?: string;
  /**
   * Bytes of the source database's log (Postgres WAL, MySQL binlog) this version hasn't replicated
   * yet. The Service reports none for other source databases, or when it can't read the source.
   */
  unreplicatedLogBytes?: number;
  errors: DiagnosticsError[];
  hasErrors: boolean;
  allWarnings: boolean;
  /** Resolved by `resolveSyncConfigVersion`; the raw `version_label` never leaves this module. */
  version?: string;
  versionHash?: string;
};

/** What shared features read from a diagnostics snapshot. */
export interface DiagnosticsSummary {
  active?: SyncConfigStatusInfo;
  deploying?: SyncConfigStatusInfo;
  connection: {
    errors: DiagnosticsError[];
    hasErrors: boolean;
  };
  /** The source database connections, without their URIs */
  databaseConnections: DatabaseConnectionInfo[];
}
