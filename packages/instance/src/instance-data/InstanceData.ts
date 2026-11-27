/**
 * @fileoverview The seam between shared instance features and the app that hosts them
 * @module instance-data/InstanceData
 *
 * The JSDoc below is the contract; `testing/contract.ts` holds the cases every adapter must pass.
 */

import type { SqliteType } from '@powersync/service-sync-rules';
import type { internal_routes } from '@powersync/service-types';

/**
 * Whether a feature can do its job for this instance, and if not, why.
 *
 * `unknown` covers loading, missing, or unrecognised information. It never implies support:
 * features treat it like `unavailable` for anything they would request or mutate.
 */
export type Capability =
  | { status: 'available' }
  | {
      status: 'unavailable';
      /** Says why, in sentence case, for the person looking at the feature */
      reason?: string;
    }
  | {
      status: 'unknown';
      /** Says why, in sentence case, for the person looking at the feature */
      reason?: string;
    };

export interface InstanceCapabilities {
  /** Reading the instance's diagnostics snapshot */
  diagnostics: Capability;
  /** Reading the instance's active and deploying sync config */
  viewSyncConfig: Capability;
  /** Editing the Sync Config Draft, including creating one by migrating Sync Rules */
  editSyncConfig: Capability;
  /** Validating sync config against the instance */
  validateSyncConfig: Capability;
  /** Deploying sync config to the instance */
  deploySyncConfig: Capability;
  /** Reading the source database schema, for the editor's autocomplete and diagnostics */
  schema: Capability;
  /** Reprocessing: rebuilding the sync buckets from the source database */
  reprocess: Capability;
}

/** Where clients and tools reach the instance. */
export interface InstanceConnectionUrls {
  /**
   * The URL the client SDKs connect to, as the app knows it; shared features never build it. Empty
   * when the app doesn't know it.
   */
  client: string;
}

/**
 * The terminology the instance's sync config uses. Display only; it gates nothing. Shared features
 * read it with `useSyncConfigFormat`, from the deployed sync config.
 */
export type SyncConfigFormat = 'sync-streams' | 'sync-rules';

/** One deployed sync config. */
export interface DeployedSyncConfigVersion {
  /** The YAML as it was deployed */
  content: string;
  /** When its deployment finished. Absent when the app doesn't know. */
  deployedAt?: Date;
}

/** The sync config an instance runs. Both are absent before the first deployment. */
export interface DeployedSyncConfig {
  /** The sync config serving clients */
  active?: DeployedSyncConfigVersion;
  /** A sync config deployed but still being processed; it replaces `active` once ready */
  deploying?: DeployedSyncConfigVersion;
}

/** A Sync Config Draft: unsaved sync config held in one browser. */
export interface SyncConfigDraft {
  content: string;
  /** When the draft was last saved. Absent when the app doesn't record it. */
  savedAt?: Date;
}

/**
 * Where the app keeps the instance's Sync Config Draft. Every call acts on the instance the
 * `InstanceData` value identifies.
 */
export interface SyncConfigDraftStore {
  /** Resolves to the draft, or `null` when the instance has none. */
  get(): Promise<SyncConfigDraft | null>;
  /** Creates or replaces the draft. Resolves once `get()` returns it. */
  save(content: string): Promise<void>;
  /** Deletes the draft. Resolves once `get()` returns `null`. */
  discard(): Promise<void>;
  /**
   * Calls `onChange` when the draft may have changed outside these calls, for example in another
   * tab, and returns a function that stops it. Optional: features re-read the draft after their
   * own writes anyway.
   */
  subscribe?(onChange: () => void): () => void;
}

/** The PowerSync Service's diagnostics response, the same shape in Cloud and self-hosted. */
export type ServiceDiagnostics = internal_routes.DiagnosticsResponse;

/** A column of a source database table, as the editor and client schema generation read it. */
export interface InstanceSchemaColumn {
  name: string;
  /** The column's type in the source database */
  type: string;
  pg_type?: string;
  /** The SQLite type clients store it as, when the Service reports it */
  sqlite_type?: number | SqliteType;
  internal_type?: string;
}

/**
 * The source database schema, as the PowerSync Service reports it. Only the parts shared features
 * read are named, so both the Service's response and Cloud's management response fit.
 */
export interface InstanceSchema {
  connections: Array<{
    id?: string;
    tag: string;
    schemas: Array<{
      name: string;
      tables: Array<{ name: string; columns: InstanceSchemaColumn[] }>;
    }>;
  }>;
  defaultConnectionTag?: string;
  defaultSchema?: string;
}

/** A source database connection, as sync config validation needs it. */
export interface InstanceSourceConnection {
  /** The source database type, for example `postgresql` or `mongodb` */
  type: string;
  /** Absent for a connection that uses the Service's default tag */
  tag?: string;
}

/** A problem the instance found in sync config, located in the content when it can be. */
export interface SyncConfigValidationIssue {
  level: 'fatal' | 'warning';
  message: string;
  /** Character offsets into the validated content */
  location?: { start_offset: number; end_offset: number };
}

/** What the instance reports after validating sync config. No issues means it is valid. */
export interface SyncConfigValidationResponse {
  /** The content as the instance validated it, when it reports it */
  content?: string;
  errors: SyncConfigValidationIssue[];
}

/** Rewrites Sync Rules (`bucket_definitions`) as equivalent Sync Streams. */
export interface SyncRulesMigrator {
  syncRulesToSyncStreams(source: string): SyncRulesMigration;
}

/** The outcome of a migration: the Sync Streams, or why the Sync Rules couldn't be rewritten. */
export type SyncRulesMigration =
  | { type: 'success'; result: string }
  | {
      type: 'error';
      diagnostics: Array<{ startOffset: number; length: number; message: string }>;
      /** Why the migration failed when no diagnostic points at the content */
      internalMessage: string;
    };

/** Something a person did in a shared feature, for the app's optional analytics. */
export type InstanceFeatureEvent = {
  name:
    | 'sync-config-edit'
    | 'sync-config-discard'
    | 'sync-config-validate'
    | 'sync-config-deploy'
    | 'client-schema-generate'
    | 'reprocess';
};

/**
 * The instance did not answer: it may be starting, redeploying, or briefly unreachable. Adapters
 * throw it for failures that are expected to pass, with a sentence-case message saying so; features
 * show it calmly instead of as an error. Any other rejection is a real error.
 */
export class InstanceUnreachableError extends Error {
  constructor(message = 'The instance isn’t responding right now. Checking again shortly.', options?: ErrorOptions) {
    super(message, options);
    this.name = 'InstanceUnreachableError';
  }
}

/**
 * The request took too long. Named `TimeoutError` like the error `AbortSignal.timeout` raises, so
 * features treat either the same way.
 */
export class InstanceRequestTimeoutError extends Error {
  constructor(message = 'The request timed out.', options?: ErrorOptions) {
    super(message, options);
    this.name = 'TimeoutError';
  }
}

export interface InstanceRequestOptions {
  /** Aborts the request when the query is cancelled. Adapters honour it where their client can. */
  signal?: AbortSignal;
}

/**
 * Everything a shared instance feature reads or does, supplied by the hosting app's adapter.
 *
 * The value is a snapshot: when the app's own state changes (a capability resolves, the user
 * switches instance) the adapter hands the provider a new value and features re-render.
 */
export interface InstanceData {
  /**
   * Identifies the instance features are showing. Every shared query key starts with it, so a
   * different instance never reads another instance's cache entries.
   */
  instanceId: string;
  capabilities: InstanceCapabilities;
  /**
   * The instance's source database connections, so the editor's diagnostics can check
   * source-specific sync config options such as MongoDB filter expressions. Absent when the app
   * doesn't know them; the editor then warns that those options can't be checked.
   */
  sourceConnections?: readonly InstanceSourceConnection[];
  connectionUrls: InstanceConnectionUrls;
  /**
   * Whether client auth accepts Supabase tokens, which makes the Supabase authenticator the default in
   * Client SDK setup. `false` hides the Supabase option; absent when the app doesn't know, which offers
   * it switched off.
   */
  supabaseAuth?: boolean;
  /** Fetches the current diagnostics snapshot. Only called while `capabilities.diagnostics` is available. */
  getDiagnostics(options?: InstanceRequestOptions): Promise<ServiceDiagnostics>;
  /** Reads the deployed sync config. Only called while `capabilities.viewSyncConfig` is available. */
  getSyncConfig(options?: InstanceRequestOptions): Promise<DeployedSyncConfig>;
  /**
   * Calls `onChange` when the deployed sync config may have changed without the features
   * changing it (a deployment elsewhere, or one finishing), and returns a function that stops it.
   * Optional: an adapter without it relies on features reading again after their own writes, and
   * whenever the instance's diagnostics show a different deployment.
   */
  subscribeToSyncConfig?(onChange: () => void): () => void;
  /** The instance's Sync Config Draft, kept wherever the app persists drafts. */
  syncConfigDrafts: SyncConfigDraftStore;
  /** Reads the source database schema. Only called while `capabilities.schema` is available. */
  getSchema(options?: InstanceRequestOptions): Promise<InstanceSchema>;
  /**
   * Validates `content` against the instance without deploying it. Resolves with the issues found,
   * none when it is valid; rejects only when validation itself couldn't run, with a message safe
   * to show (an `InstanceRequestTimeoutError` when it took too long). Only called while
   * `capabilities.validateSyncConfig` is available.
   */
  validateSyncConfig(content: string): Promise<SyncConfigValidationResponse>;
  /**
   * Deploys `content`. Resolves once the instance accepted the deployment and the app has done
   * what it can to make its own data reflect it; failing to confirm that is not a rejection.
   * Whether the sync config is still deploying is then `getSyncConfig`'s to report. Rejects when
   * the deployment wasn't accepted, with a message safe to show. Only called while
   * `capabilities.deploySyncConfig` is available.
   */
  deploySyncConfig(content: string): Promise<void>;
  /**
   * Reprocesses the instance: rebuilds its sync buckets from the source database, so every client
   * re-syncs. Resolves once the instance accepted the request and the app has done what it can to
   * make its own data reflect it; rejects with a message safe to show when it wasn't accepted.
   * Only called while `capabilities.reprocess` is available.
   */
  reprocess(): Promise<void>;
  /** Loads the Sync Rules to Sync Streams migrator. Rejects when it can't be loaded. */
  loadSyncRulesMigrator(): Promise<SyncRulesMigrator>;
  /** Records what people do in shared features. Optional and fire-and-forget. */
  track?(event: InstanceFeatureEvent): void;
}
