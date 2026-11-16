import type { DatabaseConnectionInfo } from './database-connection';
import type { ServiceDiagnostics } from '../instance-data/InstanceData';

export type SyncConfigDiagnostics = NonNullable<ServiceDiagnostics['active_sync_rules']>;
export type DiagnosticsError = SyncConfigDiagnostics['errors'][number];

/** One sync config version (active or deploying) as the Health features show it. */
export type SyncConfigStatusInfo = {
  /** The replication slot name */
  name?: string;
  timestamp?: string;
  /**
   * How far replication is behind the source database, in bytes of its log (Postgres WAL, MySQL
   * binlog). The Service reports none for other source databases, or when it can't read the source.
   */
  replicationLagBytes?: number;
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
