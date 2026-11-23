/**
 * @fileoverview The light entry: the `InstanceData` seam, its queries and the Health, Reprocess
 * and terminology features. Nothing here loads Monaco. The Monaco-heavy features have their own
 * entries, and Monaco loads with whichever chunk imports one of them:
 * - `@powersync-dashboard/instance/sync-config-editor`
 * - `@powersync-dashboard/instance/client-sdk-setup`
 *
 * Import them only from code an app loads on demand (a route, or a `React.lazy` component), never
 * from a layout every page renders.
 */

// The seam
export {
  InstanceRequestTimeoutError,
  InstanceUnreachableError,
  type Capability,
  type DeployedSyncConfig,
  type InstanceCapabilities,
  type InstanceData,
  type InstanceFeatureEvent,
  type InstanceRequestOptions,
  type InstanceSchema,
  type ServiceDiagnostics,
  type SyncConfigDraft,
  type SyncConfigDraftStore,
  type SyncConfigFormat,
  type SyncRulesMigrator
} from './instance-data/InstanceData';
export { InstanceDataProvider, guardInstanceData, useInstanceData } from './instance-data/InstanceDataProvider';
export { instanceDataKeys } from './instance-data/keys';
export {
  SERVICE_FEATURE_VERSIONS,
  formatServiceVersion,
  isServiceVersionAtLeast,
  resolveServiceVersionCapability,
  type ServiceFeatureVersions
} from './instance-data/service-versions';

// Diagnostics
export { diagnosticsSnapshotQueryOptions, useDiagnosticsQuery } from './diagnostics/diagnostics-query';

// Sync config
export { syncConfigTerm } from './sync-config/terminology';
export { useSyncConfigFormat } from './sync-config/data/sync-config-query';
export { useDeployedSyncConfig } from './sync-config/data/useDeployedSyncConfig';
export { useSourceSchemaQuery } from './sync-config/data/useSourceSchemaQuery';
export { SYNC_STREAMS_DOCS_URL, syncConfigDocsUrl } from './sync-config/editor/sync-config-editor.constants';

// Health features
export { DiagnosticsIssues, type DiagnosticsIssue } from './health/issues/DiagnosticsIssues';
export { SyncConfigStatus } from './health/sync-config-status/SyncConfigStatus';
export type { SyncConfigVersion } from './health/sync-config-status/SyncConfigStatusCard';
export { DatabaseConnectionDetails } from './health/database-connection/DatabaseConnectionDetails';
export { ReplicationActivity } from './health/replication-activity/ReplicationActivity';

// Client SDK languages and the files placeholder (the setup itself is in `./client-sdk-setup`)
export {
  CLIENT_SDKS_OVERVIEW_DOCS_URL,
  DEFAULT_CLIENT_SDK_LANGUAGE,
  getClientSdkLanguageConfig,
  isClientSdkLanguage,
  type ClientSdkLanguage
} from './client-sdk-setup/client-sdk-languages';
export { ClientSdkSetupFilesViewerSkeleton } from './client-sdk-setup/ClientSdkSetupFilesViewerSkeleton';

// Reprocess
export { ReprocessAction } from './reprocess/ReprocessAction';

// Write Path: the preload a route loader calls stays on the light entry; the guide is on its own.
export { preloadWritePathDiagrams } from './write-path/write-path-diagrams';
export { WRITE_PATH_OVERVIEW_DOCS_URL } from './write-path/write-backends';
